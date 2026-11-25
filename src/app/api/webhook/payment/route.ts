import { NextRequest, NextResponse } from "next/server";
import {
  buildPrivacySafeTTSMessage,
  extractOrderCodeFromMemo,
  reconcilePayment,
} from "@/lib/core-engine";
import {
  findOrderByCode,
  recordTransactionAndUpdateOrder,
} from "@/lib/server-store";
import type { PaymentTransaction } from "@/types/khop";

const EXPECTED_WEBHOOK_KEY =
  process.env.WEBHOOK_SECRET_KEY || "momo-tinting-webhook-secret-2026";

function verifyWebhookAuth(request: NextRequest): boolean {
  const apiKey = request.headers.get("x-api-key");
  const secureToken = request.headers.get("secure-token"); // Casso compatibility
  const authHeader = request.headers.get("authorization"); // SePay "Apikey <key>"

  if (apiKey && apiKey === EXPECTED_WEBHOOK_KEY) return true;
  if (secureToken && secureToken === EXPECTED_WEBHOOK_KEY) return true;
  if (authHeader && authHeader === `Apikey ${EXPECTED_WEBHOOK_KEY}`) return true;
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

    // Normalize SePay / Casso / Demo payload fields
    const amount = Number(body.transferAmount ?? body.amount ?? 0);
    const description = String(
      body.content ?? body.description ?? body.memo ?? ""
    );
    const senderName = String(
      body.senderName ?? body.counterAccountName ?? "NGUOI CHUYEN KHOAN"
    );
    const provider: PaymentTransaction["provider"] =
      body.provider ?? (body.transferAmount ? "SEPAY" : body.tid ? "CASSO" : "DEMO");
    const externalTxId = String(
      body.referenceCode ?? body.tid ?? body.txId ?? `TX-${Date.now()}`
    );

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid transfer amount" },
        { status: 400 }
      );
    }

    const orderCode =
      body.orderCode || extractOrderCodeFromMemo(description) || "";

    if (!orderCode) {
      return NextResponse.json({
        ok: true,
        matched: false,
        matchStatus: "UNMATCHED",
        message: "Không tìm thấy mã đơn trong nội dung chuyển khoản",
      });
    }

    const existingOrder = await findOrderByCode(orderCode);
    if (!existingOrder) {
      return NextResponse.json({
        ok: true,
        matched: false,
        orderCode,
        matchStatus: "UNMATCHED",
        message: `Không tìm thấy đơn ${orderCode}`,
      });
    }

    const reconciliation = reconcilePayment(
      existingOrder.totalAmount,
      existingOrder.paidAmount,
      amount
    );

    const updatedOrder = {
      ...existingOrder,
      paidAmount: reconciliation.totalPaid,
      status: reconciliation.newOrderStatus,
      lastSenderName: senderName,
      updatedAt: new Date().toISOString(),
    };

    const transaction: PaymentTransaction = {
      id: `tx-${Date.now()}`,
      orderId: existingOrder.id,
      orderCode: existingOrder.orderCode,
      provider,
      externalTxId,
      amount,
      description,
      senderName,
      matchStatus: reconciliation.matchStatus,
      diffAmount: reconciliation.diffAmount,
      createdAt: new Date().toISOString(),
    };

    await recordTransactionAndUpdateOrder(updatedOrder, transaction);

    // Privacy-Safe TTS (NEVER contains customer name)
    const ttsMessage = buildPrivacySafeTTSMessage(
      existingOrder.buildingOrTable,
      reconciliation.matchStatus,
      amount,
      reconciliation.diffAmount
    );

    return NextResponse.json({
      ok: true,
      matched: true,
      order: updatedOrder,
      transaction,
      reconciliation,
      ttsMessage,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Webhook processing failed", details: String(err) },
      { status: 500 }
    );
  }
}

