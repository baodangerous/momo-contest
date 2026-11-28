import { NextResponse } from "next/server";
import { FB_TOKEN_COOKIE } from "@/lib/facebook-graph";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(FB_TOKEN_COOKIE);
  return res;
}
