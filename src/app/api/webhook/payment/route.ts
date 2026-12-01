import { NextRequest, NextResponse } from "next/server";
import { extractOrderCodeFromMemo, reconcilePayment } from "@/lib/core-engine";
import {
  findOrderAndTenantByCode,
  findTransactionByGatewayId,
  recordTransactionAndUpdateOrder,
  recordUnmatchedTransaction,
} from "@/lib/server-store";
import { DEMO_SELLER_ID, getSellerScope } from "@/lib/tenant";
import type { PaymentTransaction } from "@/types/khop";

const EXPECTED_WEBHOOK_KEY =
  process.env.WEBHOOK_SECRET_KEY || "momo-tinting-webhook-secret-2026";

function verifyWebhookAuth(request: NextRequest): boolean {
  const apiKey = request.headers.get("x-api-key");
  const secureToken = request.headers.get("secure-token"); // Casso compatibility
  const authHeader = request.headers.get("authorization"); // SePay "Apikey <key>" or "Bearer <key>"

  if (apiKey && apiKey === EXPECTED_WEBHOOK_KEY) return true;
  if (secureToken && secureToken === EXPECTED_WEBHOOK_KEY) return true;
  if (
    authHeader &&
    (authHeader === `Apikey ${EXPECTED_WEBHOOK_KEY}` ||
      authHeader === `Bearer ${EXPECTED_WEBHOOK_KEY}`)
  ) {
    return true;
  }
  return false;
}

/**
 * Payment Webhook Endpoint (SePay / Casso / MoMo / Signed Demo)
 * SECURITY: Never trusts payment screenshots. Order status PAID is ONLY
 * updated here after x-api-key verification and reconciliation.
 */
export async function POST(request: NextRequest) {
  if (!verifyWebhookAuth(request)) {
    return NextResponse.json(
      { error: "Unauthorized: Invalid or missing x-api-key webhook secret" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const preferredSellerId: string | undefined =
      typeof body.sellerId === "string" && body.sellerId.trim()
        ? body.sellerId.trim()
        : getSellerScope(request).isLive
          ? getSellerScope(request).sellerId
          : undefined;
    const unmatchedSellerId = preferredSellerId ?? DEMO_SELLER_ID;

    // Chuẩn hóa payload MoMo Business IPN / SePay / Casso / payOS / Demo
    if (typeof body.resultCode === "number" && body.resultCode !== 0) {
      return NextResponse.json({
        ok: true,
        matched: false,
        provider: "MOMO",
        message: `Giao dịch MoMo chưa thành công (resultCode=${body.resultCode})`,
      });
    }

    const amount = Number(body.transferAmount ?? body.amount ?? 0);
    const description = String(
      body.orderInfo ?? body.content ?? body.description ?? body.memo ?? ""
    );
    const senderName = String(
      body.senderName ??
        body.counterAccountName ??
        (body.partnerCode ? "KHACH VI MOMO" : "NGUOI CHUYEN KHOAN")
    );
    const isMoMoIpn = Boolean(body.partnerCode || body.transId || body.payType);
    const provider: PaymentTransaction["provider"] =
      body.provider ??
      (isMoMoIpn
        ? "MOMO"
        : body.transferAmount
          ? "SEPAY"
          : body.tid
            ? "CASSO"
            : "DEMO");
    const gatewayTransactionId = String(
      body.gateway_transaction_id ??
        body.gatewayTransactionId ??
        body.transId ??
        body.referenceCode ??
        body.tid ??
        body.txId ??
        `TX-${Date.now()}`
    );

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid transfer amount" },
        { status: 400 }
      );
    }

    // Idempotency check: prevent SePay/Casso duplicate webhook retries from double-counting revenue
    const duplicateTx = await findTransactionByGatewayId(
      gatewayTransactionId,
      preferredSellerId
    );
    if (duplicateTx) {
      return NextResponse.json({
        ok: true,
        matched: true,
        duplicate: true,
        gatewayTransactionId,
        transaction: duplicateTx,
        message:
          "Giao dịch đã được ghi nhận trước đó (Idempotent — chống cộng trùng doanh thu)",
      });
    }

    const orderCode =
      body.orderCode || extractOrderCodeFromMemo(description) || "";

    if (!orderCode) {
      const unmatchedTx: PaymentTransaction = {
        id: `tx-unmatched-${Date.now()}`,
        provider,
        gatewayTransactionId,
        externalTxId: gatewayTransactionId,
        amount,
        description,
        senderName,
        matchStatus: "UNMATCHED",
        diffAmount: 0,
        createdAt: new Date().toISOString(),
      };
      recordUnmatchedTransaction(unmatchedTx, unmatchedSellerId);
      return NextResponse.json({
        ok: true,
        matched: false,
        matchStatus: "UNMATCHED",
        transaction: unmatchedTx,
        message: "Chưa thấy mã đơn trong nội dung CK — đã đưa vào hàng chờ gán tay",
      });
    }

    const found = await findOrderAndTenantByCode(orderCode, preferredSellerId);
    if (!found) {
      const unmatchedTx: PaymentTransaction = {
        id: `tx-unmatched-${Date.now()}`,
        orderCode,
        provider,
        gatewayTransactionId,
        externalTxId: gatewayTransactionId,
        amount,
        description,
        senderName,
        matchStatus: "UNMATCHED",
        diffAmount: 0,
        createdAt: new Date().toISOString(),
      };
      recordUnmatchedTransaction(unmatchedTx, unmatchedSellerId);
      return NextResponse.json({
        ok: true,
        matched: false,
        orderCode,
        matchStatus: "UNMATCHED",
        transaction: unmatchedTx,
        message: `Không tìm thấy đơn ${orderCode} — đã đưa vào hàng chờ gán tay`,
      });
    }

    const { order: existingOrder, sellerId: ownerSellerId } = found;
    const reconciliation = reconcilePayment(
      existingOrder.totalAmount,
      existingOrder.paidAmount,
      amount
    );

    const updatedOrder = {
      ...existingOrder,
      paidAmount: reconciliation.totalPaid,
      status: reconciliation.newOrderStatus,
      paymentMethod: "BANK_TRANSFER" as const,
      lastSenderName: senderName,
      updatedAt: new Date().toISOString(),
    };

    const transaction: PaymentTransaction = {
      id: `tx-${Date.now()}`,
      orderId: existingOrder.id,
      orderCode: existingOrder.orderCode,
      provider,
      gatewayTransactionId,
      externalTxId: gatewayTransactionId,
      amount,
      description,
      senderName,
      matchStatus: reconciliation.matchStatus,
      diffAmount: reconciliation.diffAmount,
      createdAt: new Date().toISOString(),
    };

    await recordTransactionAndUpdateOrder(updatedOrder, transaction, ownerSellerId);

    return NextResponse.json({
      ok: true,
      matched: true,
      order: updatedOrder,
      transaction,
      reconciliation,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Webhook processing failed", details: String(err) },
      { status: 500 }
    );
  }
}
