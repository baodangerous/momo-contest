import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { buildMoMoQRPayload, buildVietQRUrl } from "@/lib/core-engine";

/**
 * Tạo / tải ảnh QR động:
 * - MoMo (`provider=MOMO` hoặc `bank=MOMO`): render trực tiếp QR SVG chuẩn MoMo (`2|99|...`) quét được ngay trên app MoMo.
 * - Ngân hàng (`MB`, `VCB`, `TCB`...): tải ảnh VietQR chuẩn Napas về máy (tránh lỗi CORS từ img.vietqr.io).
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const provider = (p.get("provider") ?? "").toUpperCase();
  const bankCode = (p.get("bank") ?? "").toUpperCase().slice(0, 20);
  const accountNo = (p.get("acc") ?? "").replace(/[\s.-]+/g, "").slice(0, 30);
  const accountName = (p.get("name") ?? "").slice(0, 60);
  const orderCode = (p.get("code") ?? "").slice(0, 20);
  const rawAmount = Number(p.get("amount") ?? 0);
  const amount = Number.isFinite(rawAmount) ? Math.max(0, Math.round(rawAmount)) : NaN;

  if (
    !orderCode ||
    !Number.isFinite(amount) ||
    !/^\d{4,30}$/.test(accountNo)
  ) {
    return NextResponse.json({ error: "Thiếu thông tin QR" }, { status: 400 });
  }

  const fileNameBase = `QR-${orderCode.replace(/[^A-Za-z0-9-]/g, "")}`;

  // 1. Tạo QR MoMo chuẩn quét trực tiếp trên app MoMo
  if (provider === "MOMO" || bankCode === "MOMO") {
    const payload = buildMoMoQRPayload({
      accountNo,
      accountName: accountName || "TIN TING",
      amount,
      orderCode,
    });
    const svg = await QRCode.toString(payload, {
      type: "svg",
      width: 480,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#A50064",
        light: "#FFFFFF",
      },
    });
    const isDownload = p.get("download") === "1";
    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        ...(isDownload
          ? { "Content-Disposition": `attachment; filename="${fileNameBase}-MoMo.svg"` }
          : {}),
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  // 2. VietQR Ngân hàng chuẩn Napas
  if (!/^[A-Za-z0-9]+$/.test(bankCode)) {
    return NextResponse.json({ error: "Thiếu mã ngân hàng" }, { status: 400 });
  }

  const url = buildVietQRUrl({ bankCode, accountNo, accountName, amount, orderCode });
  const upstream = await fetch(url, { redirect: "follow" }).catch(() => null);
  if (!upstream?.ok) {
    return NextResponse.json({ error: "Không tải được ảnh QR" }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "image/png";
  const ext = contentType.includes("svg") ? "svg" : contentType.includes("jpeg") ? "jpg" : "png";

  return new NextResponse(await upstream.arrayBuffer(), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${fileNameBase}.${ext}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
