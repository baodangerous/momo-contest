import { NextRequest, NextResponse } from "next/server";
import {
  adoptClientFlags,
  adoptClientOrder,
  clearCustomerFlag,
  listCustomerFlags,
  recordBoomedOrder,
  updateCustomerFlagNote,
} from "@/lib/server-store";

export async function GET() {
  return NextResponse.json({ flags: listCustomerFlags() });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    adoptClientFlags(body.flags);
    adoptClientOrder(body.order);

    if (body.action === "mark_boom") {
      const result = await recordBoomedOrder(
        String(body.orderId ?? ""),
        body.note ? String(body.note) : undefined
      );
      if (!result) {
        return NextResponse.json({ error: "Không tìm thấy đơn" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, ...result, flags: listCustomerFlags() });
    }

    if (body.action === "update_note") {
      const flag = await updateCustomerFlagNote(
        String(body.customerKey ?? ""),
        String(body.note ?? "")
      );
      if (!flag) {
        return NextResponse.json({ error: "Không tìm thấy khách" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, flag, flags: listCustomerFlags() });
    }

    if (body.action === "clear") {
      await clearCustomerFlag(String(body.customerKey ?? ""));
      return NextResponse.json({ ok: true, flags: listCustomerFlags() });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: "Invalid request payload", details: String(err) },
      { status: 400 }
    );
  }
}
