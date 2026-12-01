import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  SHOP_NAME_COOKIE,
  SHOP_OWNER_COOKIE,
  SHOP_PHONE_COOKIE,
  SHOP_UID_COOKIE,
  getShopSessionFromRequest,
} from "@/lib/tenant";

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9) return "Tài khoản chủ quán";
  return `${digits.slice(0, 3)}x xxx ${digits.slice(-3)}`;
}

/**
 * Phiên đăng nhập chủ quán mở cho MỌI người dùng (không phụ thuộc quyền test Meta App).
 * - Chỉ cần nhập Tên quán (và SĐT tùy chọn) -> cấp cookie httpOnly tt_shop_uid riêng biệt,
 *   tách dữ liệu hoàn toàn khỏi bản Demo và khỏi người dùng khác.
 */
export async function GET(request: NextRequest) {
  const shop = getShopSessionFromRequest(request);
  return NextResponse.json({
    authenticated: Boolean(shop),
    shop,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      shopName?: string;
      ownerName?: string;
      phone?: string;
    };

    const shopName = String(body.shopName ?? "").trim().slice(0, 80);
    if (shopName.length < 2) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên quán (ít nhất 2 ký tự)." },
        { status: 400 }
      );
    }

    const ownerName = String(body.ownerName ?? "").trim().slice(0, 80) || shopName;
    const rawPhone = String(body.phone ?? "").replace(/\s+/g, "");
    if (rawPhone && !/^0[35789]\d{8}$/.test(rawPhone)) {
      return NextResponse.json(
        { error: "Số điện thoại chưa đúng định dạng 10 số Việt Nam (hoặc để trống)." },
        { status: 400 }
      );
    }

    const phoneMasked = rawPhone ? maskPhone(rawPhone) : "Tài khoản chủ quán";
    const existing = getShopSessionFromRequest(request);
    const id = existing?.id || crypto.randomBytes(10).toString("hex");

    const cookieOpts = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60, // 30 ngày
      path: "/",
    };

    const res = NextResponse.json({
      ok: true,
      shop: { id, shopName, ownerName, phoneMasked },
    });

    res.cookies.set(SHOP_UID_COOKIE, id, cookieOpts);
    res.cookies.set(SHOP_NAME_COOKIE, shopName, cookieOpts);
    res.cookies.set(SHOP_OWNER_COOKIE, ownerName, cookieOpts);
    res.cookies.set(SHOP_PHONE_COOKIE, phoneMasked, cookieOpts);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể tạo phiên chủ quán", details: String(err) },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SHOP_UID_COOKIE);
  res.cookies.delete(SHOP_NAME_COOKIE);
  res.cookies.delete(SHOP_OWNER_COOKIE);
  res.cookies.delete(SHOP_PHONE_COOKIE);
  return res;
}
