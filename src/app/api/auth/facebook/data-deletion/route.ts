import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getFacebookAppConfig } from "@/lib/facebook-graph";
import { clearSellerStore } from "@/lib/server-store";
import { getSupabaseServerClient } from "@/lib/supabase";

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
}

function parseSignedRequest(
  signedRequest: string,
  appSecret: string
): { user_id?: string } | null {
  const parts = signedRequest.split(".");
  if (parts.length !== 2) return null;
  const [encodedSig, encodedPayload] = parts;
  const sig = base64UrlDecode(encodedSig);
  const expectedSig = createHmac("sha256", appSecret).update(encodedPayload).digest();
  if (sig.length !== expectedSig.length || !timingSafeEqual(sig, expectedSig)) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload).toString("utf8"));
    return payload && typeof payload === "object" ? (payload as { user_id?: string }) : null;
  } catch {
    return null;
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Tin Ting Meta Data Deletion Callback",
    instructionsUrl: "/data-deletion",
  });
}

/**
 * Meta Data Deletion Request Callback (yêu cầu chính thức khi bật Live / App Review trên Meta).
 * Nhận form-encoded `signed_request`, xác thực chữ ký HMAC-SHA256 bằng FACEBOOK_APP_SECRET,
 * xóa sạch dữ liệu của người dùng (`fb:<user_id>`) rồi trả `{ url, confirmation_code }`.
 */
export async function POST(request: NextRequest) {
  const config = getFacebookAppConfig();
  if (!config) {
    return NextResponse.json({ error: "Meta App chưa được cấu hình" }, { status: 503 });
  }

  let signedRequest = "";
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => ({}));
    signedRequest = String((body as { signed_request?: string }).signed_request ?? "");
  } else {
    const formData = await request.formData().catch(() => null);
    signedRequest = String(formData?.get("signed_request") ?? "");
  }

  if (!signedRequest) {
    return NextResponse.json({ error: "Missing signed_request" }, { status: 400 });
  }

  const parsed = parseSignedRequest(signedRequest, config.appSecret);
  if (!parsed || !parsed.user_id) {
    return NextResponse.json({ error: "Invalid signed_request signature" }, { status: 403 });
  }

  const sellerId = `fb:${parsed.user_id}`;
  clearSellerStore(sellerId);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase.from("orders").delete().eq("seller_id", sellerId);
    await supabase.from("customer_flags").delete().like("customer_key", `${sellerId}:%`);
  }

  const confirmationCode = createHash("sha256")
    .update(`${sellerId}:${Date.now()}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();

  const statusUrl = new URL(`/data-deletion?code=${confirmationCode}`, request.url).toString();
  return NextResponse.json({
    url: statusUrl,
    confirmation_code: confirmationCode,
  });
}
