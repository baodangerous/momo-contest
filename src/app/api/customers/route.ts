import { NextRequest, NextResponse } from "next/server";
import {
  adoptClientFlags,
  adoptClientOrder,
  clearCustomerFlag,
  listCustomerFlags,
  recordBoomedOrder,
  updateCustomerFlagNote,
} from "@/lib/server-store";
import { getSellerScope } from "@/lib/tenant";

export async function GET(request: NextRequest) {
  const { sellerId } = getSellerScope(request);
  return NextResponse.json({ flags: listCustomerFlags(sellerId) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sellerId } = getSellerScope(request, body.mode);
    adoptClientFlags(body.flags, sellerId);
    adoptClientOrder(body.order, sellerId);

    if (body.action === "mark_boom") {
      const result = await recordBoomedOrder(
        String(body.orderId ?? ""),
        body.note ? String(body.note) : undefined,
        sellerId
      );
      if (!result) {
        return NextResponse.json({ error: "Không tìm thấy đơn" }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        ...result,
        flags: listCustomerFlags(sellerId),
      });
    }

    if (body.action === "update_note") {
      const flag = await updateCustomerFlagNote(
        String(body.customerKey ?? ""),
        String(body.note ?? ""),
        sellerId
      );
      if (!flag) {
        return NextResponse.json({ error: "Không tìm thấy khách" }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        flag,
        flags: listCustomerFlags(sellerId),
      });
    }

    if (body.action === "clear") {
      await clearCustomerFlag(String(body.customerKey ?? ""), sellerId);
      return NextResponse.json({ ok: true, flags: listCustomerFlags(sellerId) });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: "Invalid request payload", details: String(err) },
      { status: 400 }
    );
  }
}
