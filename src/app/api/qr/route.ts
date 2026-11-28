import { NextResponse } from "next/server";
import { buildVietQRUrl } from "@/lib/core-engine";

/**
 * Tải ảnh VietQR về máy (img.vietqr.io không cho trình duyệt tải trực tiếp vì CORS).
 * Chỉ dựng link VietQR từ tham số, không phải proxy mở cho URL tùy ý.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const bankCode = (p.get("bank") ?? "").slice(0, 20);
  const accountNo = (p.get("acc") ?? "").slice(0, 30);
  const accountName = (p.get("name") ?? "").slice(0, 60);
  const orderCode = (p.get("code") ?? "").slice(0, 20);
  const amount = Number(p.get("amount") ?? 0);

  if (!/^[A-Za-z0-9]+$/.test(bankCode) || !/^\d{4,30}$/.test(accountNo) || !orderCode || !Number.isFinite(amount)) {
    return NextResponse.json({ error: "Thiếu thông tin QR" }, { status: 400 });
  }

  const url = buildVietQRUrl({ bankCode, accountNo, accountName, amount, orderCode });
  const upstream = await fetch(url, { redirect: "follow" }).catch(() => null);
  if (!upstream?.ok) {
    return NextResponse.json({ error: "Không tải được ảnh QR" }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "image/png";
  const ext = contentType.includes("svg") ? "svg" : contentType.includes("jpeg") ? "jpg" : "png";
  const fileName = `QR-${orderCode.replace(/[^A-Za-z0-9-]/g, "")}.${ext}`;

  return new NextResponse(await upstream.arrayBuffer(), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
