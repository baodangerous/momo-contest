import type { NextRequest } from "next/server";
import { FB_UID_COOKIE } from "@/lib/facebook-graph";

export const DEMO_SELLER_ID = "demo";
export const SHOP_UID_COOKIE = "tt_shop_uid";
export const SHOP_NAME_COOKIE = "tt_shop_name";
export const SHOP_OWNER_COOKIE = "tt_shop_owner";
export const SHOP_PHONE_COOKIE = "tt_shop_phone";

export interface SellerScope {
  sellerId: string;
  isLive: boolean;
}

export interface ShopSessionInfo {
  id: string;
  shopName: string;
  ownerName: string;
  phoneMasked: string;
}

export function getShopSessionFromRequest(request: NextRequest): ShopSessionInfo | null {
  const id = request.cookies.get(SHOP_UID_COOKIE)?.value?.trim();
  const shopName = request.cookies.get(SHOP_NAME_COOKIE)?.value?.trim();
  if (!id || !shopName) return null;
  const ownerName = request.cookies.get(SHOP_OWNER_COOKIE)?.value?.trim() || shopName;
  const phoneMasked =
    request.cookies.get(SHOP_PHONE_COOKIE)?.value?.trim() || "Tài khoản chủ quán";
  return { id, shopName, ownerName, phoneMasked };
}

/**
 * Xác định không gian dữ liệu (tenant) của người bán từ cookie httpOnly phía server.
 * - Mỗi người dùng đăng nhập Facebook thật có sellerId riêng ("fb:<fbUid>").
 * - Mỗi chủ quán đăng nhập trực tiếp bằng tên quán (không cần Fanpage) có sellerId riêng ("shop:<shopUid>").
 * - Cả hai đều tách biệt hoàn toàn với chế độ Demo ("demo") và tách biệt giữa các người dùng với nhau.
 */
export function getSellerScope(
  request: NextRequest,
  explicitMode?: string | null
): SellerScope {
  const modeParam =
    explicitMode?.toLowerCase() ??
    request.nextUrl.searchParams.get("mode")?.toLowerCase() ??
    null;

  if (modeParam === "demo" || modeParam === "mock") {
    return { sellerId: DEMO_SELLER_ID, isLive: false };
  }

  const fbUid = request.cookies.get(FB_UID_COOKIE)?.value?.trim();
  if (fbUid) {
    return { sellerId: `fb:${fbUid}`, isLive: true };
  }

  const shopUid = request.cookies.get(SHOP_UID_COOKIE)?.value?.trim();
  if (shopUid) {
    return { sellerId: `shop:${shopUid}`, isLive: true };
  }

  return { sellerId: DEMO_SELLER_ID, isLive: false };
}
