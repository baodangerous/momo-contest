import { NextResponse } from "next/server";
import {
  FB_NAME_COOKIE,
  FB_STATE_COOKIE,
  FB_TOKEN_COOKIE,
  FB_UID_COOKIE,
} from "@/lib/facebook-graph";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(FB_TOKEN_COOKIE);
  res.cookies.delete(FB_UID_COOKIE);
  res.cookies.delete(FB_NAME_COOKIE);
  res.cookies.delete(FB_STATE_COOKIE);
  return res;
}
