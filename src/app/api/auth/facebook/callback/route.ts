import { NextRequest, NextResponse } from "next/server";
import {
  FB_STATE_COOKIE,
  FB_TOKEN_COOKIE,
  exchangeCodeForToken,
  facebookRedirectUri,
  getFacebookUserName,
} from "@/lib/facebook-graph";

/** Bước 2 của OAuth: Facebook trả về code, đổi lấy token và lưu trong cookie httpOnly. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const back = (status: string, name?: string) => {
    const url = new URL("/", request.url);
    url.searchParams.set("fb", status);
    if (name) url.searchParams.set("fbName", name);
    const res = NextResponse.redirect(url);
    res.cookies.delete(FB_STATE_COOKIE);
    return res;
  };

  if (params.get("error")) return back("denied");
  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get(FB_STATE_COOKIE)?.value;
  if (!code || !state || !expected || state !== expected) return back("invalid_state");

  try {
    const token = await exchangeCodeForToken(code, facebookRedirectUri(request));
    const name = await getFacebookUserName(token);
    const res = back("connected", name);
    res.cookies.set(FB_TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 2 * 60 * 60, // token ngắn hạn của Facebook sống khoảng 1–2 giờ
      path: "/",
    });
    return res;
  } catch (err) {
    console.warn("Facebook OAuth failed:", err);
    return back("error");
  }
}
