import { NextRequest, NextResponse } from "next/server";
import { reconcilePayment } from "@/lib/core-engine";
import {
  adoptClientOrder,
  assignUnmatchedTransaction,
  clearSellerStore,
  findOrderById,
  listCustomerFlags,
  listOrders,
  listTransactions,
  listUnmatchedTransactions,
  markOrderDeliveredAndPurge,
  recordTransactionAndUpdateOrder,
  resetDemoStore,
  saveEphemeralDelivery,
  upsertOrders,
} from "@/lib/server-store";
import { DEMO_SELLER_ID, getSellerScope } from "@/lib/tenant";
import type { GateType, Order, PaymentTransaction } from "@/types/khop";

export async function GET(request: NextRequest) {
  const gateParam = request.nextUrl.searchParams.get("gate") as GateType | null;
  const { sellerId, isLive } = getSellerScope(request);
  const orders = await listOrders(gateParam ?? undefined, sellerId);
  const transactions = listTransactions(sellerId);
  const unmatchedTransactions = listUnmatchedTransactions(sellerId);
  return NextResponse.json({
    sellerId,
    isLive,
    orders,
    transactions,
    unmatchedTransactions,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sellerId, isLive } = getSellerScope(request, body.mode);
    if (body.action) adoptClientOrder(body.order, sellerId);

    if (body.action === "reset_demo") {
      if (process.env.DISABLE_DEMO_PAYMENTS === "1") {
        return NextResponse.json({ error: "Đã tắt chế độ demo" }, { status: 403 });
      }
      resetDemoStore();
      return NextResponse.json({
        ok: true,
        orders: await listOrders(undefined, DEMO_SELLER_ID),
        flags: listCustomerFlags(DEMO_SELLER_ID),
      });
    }

    if (body.action === "clear_live") {
      if (!isLive) {
        return NextResponse.json({ error: "Chưa đăng nhập phiên thật" }, { status: 401 });
      }
      clearSellerStore(sellerId);
      return NextResponse.json({
        ok: true,
        orders: [],
        flags: [],
      });
    }

    if (body.action === "save_delivery") {
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const saved = await saveEphemeralDelivery(
        body.orderId,
        {
          orderId: body.orderId,
          roomNumber: String(body.roomNumber ?? ""),
          phoneNumber: String(body.phoneNumber ?? ""),
          deliveryNote: String(body.deliveryNote ?? ""),
          expiresAt,
          isPurged: false,
        },
        sellerId
      );
      return NextResponse.json({ ok: true, ephemeralDelivery: saved });
    }

    if (body.action === "collect_cash") {
      const existing = await findOrderById(String(body.orderId ?? ""), sellerId);
      if (!existing) {
        return NextResponse.json({ error: "Không tìm thấy đơn" }, { status: 404 });
      }
      const remaining = Math.max(0, existing.totalAmount - existing.paidAmount);
      if (remaining === 0) {
        return NextResponse.json({ ok: true, order: existing });
      }
      const now = new Date().toISOString();
      const updated: Order = {
        ...existing,
        paidAmount: existing.totalAmount,
        status: "PAID",
        paymentMethod: "CASH",
        cashAmount: remaining,
        cashCollectedAt: now,
        updatedAt: now,
      };
      const transaction: PaymentTransaction = {
        id: `tx-cash-${Date.now()}`,
        orderId: existing.id,
        orderCode: existing.orderCode,
        provider: "CASH",
        externalTxId: `CASH-${Date.now()}`,
        amount: remaining,
        description: `Thu tiền mặt ${existing.orderCode}`,
        senderName: "TIEN MAT",
        matchStatus: "EXACT",
        diffAmount: 0,
        createdAt: now,
      };
      await recordTransactionAndUpdateOrder(updated, transaction, sellerId);
      return NextResponse.json({ ok: true, order: updated, transaction });
    }

    if (body.action === "mark_delivered") {
      const updated = await markOrderDeliveredAndPurge(body.orderId, sellerId);
      return NextResponse.json({ ok: true, order: updated });
    }

    if (body.action === "assign_unmatched") {
      const txId = String(body.txId ?? "");
      const targetOrder = await findOrderById(String(body.orderId ?? ""), sellerId);
      const tx = listTransactions(sellerId).find((t) => t.id === txId);
      if (!targetOrder || !tx) {
        return NextResponse.json(
          { error: "Không tìm thấy đơn hoặc giao dịch" },
          { status: 404 }
        );
      }
      const rec = reconcilePayment(targetOrder.totalAmount, targetOrder.paidAmount, tx.amount);
      const updatedOrder: Order = {
        ...targetOrder,
        paidAmount: rec.totalPaid,
        status: rec.newOrderStatus,
        paymentMethod: "BANK_TRANSFER",
        lastSenderName: tx.senderName,
        updatedAt: new Date().toISOString(),
      };
      const assigned = await assignUnmatchedTransaction(
        txId,
        targetOrder,
        updatedOrder,
        sellerId
      );
      return NextResponse.json({
        ok: true,
        order: assigned?.order,
        transaction: assigned?.transaction,
        reconciliation: rec,
      });
    }

    const incoming: Order[] = Array.isArray(body.orders)
      ? body.orders
      : body.order
        ? [body.order]
        : [];

    if (incoming.length === 0) {
      return NextResponse.json({ error: "No orders provided" }, { status: 400 });
    }

    const saved = await upsertOrders(incoming, sellerId);
    return NextResponse.json({ ok: true, orders: saved });
  } catch (err) {
    return NextResponse.json(
      { error: "Invalid request payload", details: String(err) },
      { status: 400 }
    );
  }
}
