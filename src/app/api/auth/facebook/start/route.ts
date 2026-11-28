import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  FB_SCOPES,
  FB_STATE_COOKIE,
  facebookDialogUrl,
  facebookRedirectUri,
  getFacebookAppConfig,
} from "@/lib/facebook-graph";

/** Bước 1 của OAuth: chuyển người bán sang hộp thoại cấp quyền của Facebook. */
export async function GET(request: NextRequest) {
  const config = getFacebookAppConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/?fb=not_configured", request.url));
  }
  const state = randomBytes(16).toString("hex");
  const dialog = new URL(facebookDialogUrl());
  dialog.searchParams.set("client_id", config.appId);
  dialog.searchParams.set("redirect_uri", facebookRedirectUri(request));
  dialog.searchParams.set("state", state);
  dialog.searchParams.set("scope", FB_SCOPES.join(","));
  dialog.searchParams.set("response_type", "code");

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
