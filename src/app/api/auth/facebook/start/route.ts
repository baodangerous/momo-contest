import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  FB_SCOPES,
  FB_STATE_COOKIE,
  facebookDialogUrl,
  facebookRedirectUri,
  getFacebookAppConfig,
} from "@/lib/facebook-graph";

/**
 * Bước 1 của OAuth: chuyển người bán sang hộp thoại cấp quyền của Facebook.
 * Hỗ trợ:
 * - ?rerequest=1: yêu cầu Facebook hỏi lại các quyền Fanpage mà người dùng từng bỏ qua
 * - ?basic=1: chỉ xin public_profile (dùng khi Meta App chưa bật Pages API)
 */
export async function GET(request: NextRequest) {
  const config = getFacebookAppConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/?fb=not_configured", request.url));
  }

  const params = request.nextUrl.searchParams;
  const isBasic = params.get("basic") === "1";
  const isRerequest = params.get("rerequest") === "1";
  const scopes = isBasic ? ["public_profile"] : FB_SCOPES;

  const state = randomBytes(16).toString("hex");
  const dialog = new URL(facebookDialogUrl());
  dialog.searchParams.set("client_id", config.appId);
  dialog.searchParams.set("redirect_uri", facebookRedirectUri(request));
  dialog.searchParams.set("state", state);
  dialog.searchParams.set("response_type", "code");

  // Facebook Login for Business yêu cầu truyền config_id (đã gắn 3 quyền Fanpage trong Configuration)
  if (config.configId && !isBasic) {
    dialog.searchParams.set("config_id", config.configId);
    dialog.searchParams.set("override_default_response_type", "true");
  } else {
    dialog.searchParams.set("scope", scopes.join(","));
  }
  if (isRerequest) {
    dialog.searchParams.set("auth_type", "rerequest");
  }

  const res = NextResponse.redirect(dialog);
  res.cookies.set(FB_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}
