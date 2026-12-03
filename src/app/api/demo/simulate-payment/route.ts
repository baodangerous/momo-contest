import { NextRequest, NextResponse } from "next/server";
import { POST as handlePaymentWebhook } from "@/app/api/webhook/payment/route";
import { adoptClientOrder } from "@/lib/server-store";
import { getSellerScope } from "@/lib/tenant";

/**
 * Nút "Giả lập tiền về" / "Giả lập Quét QR & Thanh toán" của bản demo.
 * Trình duyệt không giữ key webhook: route này chạy trên server, gắn WEBHOOK_SECRET_KEY rồi chuyển
 * tiếp payload sang /api/webhook/payment, nên vẫn đi qua đúng bước xác thực và đối soát như tiền về thật.
 * Tắt hẳn khi nối ngân hàng thật bằng biến DISABLE_DEMO_PAYMENTS=1.
 */
export async function POST(request: NextRequest) {
  if (process.env.DISABLE_DEMO_PAYMENTS === "1") {
    return NextResponse.json({ error: "Giả lập thanh toán đã tắt" }, { status: 403 });
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  }

  const { sellerId, isLive } = getSellerScope(
    request,
    typeof (payload as Record<string, unknown>).mode === "string"
      ? String((payload as Record<string, unknown>).mode)
      : undefined
  );

  // Chế độ LIVE (tài khoản thật / Facebook thật) tuyệt đối không cho giả lập thanh toán vào dữ liệu thật
  if (isLive) {
    return NextResponse.json(
      { error: "Chế độ LIVE chỉ ghi nhận thanh toán thật từ Webhook ngân hàng / MoMo hoặc thu tiền mặt." },
      { status: 403 }
    );
  }

  // Bản chụp đơn đi riêng, không chuyển sang webhook (ngân hàng thật không gửi trường này)
  const { order: orderSnapshot, ...webhookPayload } = payload as Record<string, unknown>;
  adoptClientOrder(orderSnapshot, sellerId);

  const secret = process.env.WEBHOOK_SECRET_KEY || "momo-tinting-webhook-secret-2026";
  const forwarded = new NextRequest(new URL("/api/webhook/payment", request.url), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": secret },
    body: JSON.stringify({ ...webhookPayload, sellerId }),
  });
  return handlePaymentWebhook(forwarded);
}
