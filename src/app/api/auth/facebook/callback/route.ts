import { NextRequest, NextResponse } from "next/server";
import {
  FB_NAME_COOKIE,
  FB_STATE_COOKIE,
  FB_TOKEN_COOKIE,
  FB_UID_COOKIE,
  exchangeCodeForToken,
  facebookRedirectUri,
  getFacebookUserProfile,
  listManagedPages,
} from "@/lib/facebook-graph";

/**
 * Bước 2 của OAuth:
 * - Đổi code lấy Long-lived User Access Token (~60 ngày)
 * - Lấy Facebook User ID & Tên thật từ Graph API /me
 * - Lưu token + uid + name trong httpOnly cookies (bảo mật phía server, phân tách dữ liệu theo từng người dùng)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const back = (
    status: string,
    extra?: { name?: string; uid?: string; pageName?: string; reason?: string }
  ) => {
    const url = new URL("/", request.url);
    url.searchParams.set("fb", status);
    if (extra?.name) url.searchParams.set("fbName", extra.name);
    if (extra?.uid) url.searchParams.set("fbId", extra.uid);
    if (extra?.pageName) url.searchParams.set("fbPage", extra.pageName);
    if (extra?.reason) url.searchParams.set("fbReason", extra.reason);
    const res = NextResponse.redirect(url);
    res.cookies.delete(FB_STATE_COOKIE);
    return res;
  };

  if (params.get("error")) {
    const reason = params.get("error_description") || params.get("error_reason") || undefined;
    return back("denied", { reason });
  }

  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get(FB_STATE_COOKIE)?.value;
  if (!code || !state || !expected || state !== expected) return back("invalid_state");

  try {
    const { accessToken, expiresIn } = await exchangeCodeForToken(
      code,
      facebookRedirectUri(request)
    );
    const [profile, pages] = await Promise.all([
      getFacebookUserProfile(accessToken),
      listManagedPages(accessToken),
    ]);
    const firstPageName = pages[0]?.name;

    const maxAge = Math.min(Math.max(expiresIn, 3600), 60 * 24 * 60 * 60);
    const cookieOpts = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      maxAge,
      path: "/",
    };

    const res = back("connected", {
      name: profile.name,
      uid: profile.id,
      pageName: firstPageName,
    });
    res.cookies.set(FB_TOKEN_COOKIE, accessToken, cookieOpts);
    res.cookies.set(FB_UID_COOKIE, profile.id, cookieOpts);
    res.cookies.set(FB_NAME_COOKIE, profile.name, cookieOpts);
    return res;
  } catch (err) {
    console.warn("Facebook OAuth failed:", err);
    const reason = err instanceof Error ? err.message.slice(0, 180) : undefined;
    return back("error", { reason });
  }
}
