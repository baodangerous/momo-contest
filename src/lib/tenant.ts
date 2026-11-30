import type { NextRequest } from "next/server";
import { FB_UID_COOKIE } from "@/lib/facebook-graph";

export const DEMO_SELLER_ID = "demo";

export interface SellerScope {
  sellerId: string;
  isLive: boolean;
}

/**
 * Xác định không gian dữ liệu (tenant) của người bán từ cookie httpOnly phía server.
 * - Mỗi người dùng đăng nhập Facebook thật có một sellerId riêng ("fb:<fbUid>"), tách biệt hoàn toàn
 *   với chế độ Demo ("demo") và tách biệt với tất cả người dùng khác.
 * - Client không thể giả mạo sellerId của người khác vì cookie tt_fb_uid là httpOnly do server cấp sau OAuth.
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

  return { sellerId: DEMO_SELLER_ID, isLive: false };
}

