import { NextRequest, NextResponse } from "next/server";
import { POST as handleParseOrder } from "@/app/api/parse-order/route";
import {
  FB_UID_COOKIE,
  fetchFacebookPostMessage,
  getFacebookAppConfig,
  verifyMetaWebhookSignature,
} from "@/lib/facebook-graph";
import { maskPIIBeforeAI } from "@/lib/privacy";
import {
  getLivePageBinding,
  getLivePostContext,
  registerLivePostContext,
} from "@/lib/server-store";

const VERIFY_TOKEN =
  process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN?.trim() || "tinting-meta-webhook-2026";

/**
 * Meta Page Webhook Verification (GET).
 * Dán URL `https://<domain>/api/webhook/facebook` và Verify Token vào Meta Developer → Webhooks → Page (field: feed).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (mode === "subscribe" && token === VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json(
    {
      ok: false,
      error: "Webhook verification failed",
      hint: "Kiểm tra FACEBOOK_WEBHOOK_VERIFY_TOKEN khớp với Verify Token trên Meta Developer Console.",
    },
    { status: 403 }
  );
}

interface MetaFeedChangeValue {
  item?: string;
  verb?: string;
  post_id?: string;
  comment_id?: string;
  message?: string;
  from?: { id?: string; name?: string };
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: MetaFeedChangeValue;
    }>;
  }>;
}

/**
 * Meta Page Feed Webhook (POST): nhận bình luận mới theo thời gian thực ngay khi khách comment lên Fanpage!
 * - Xác thực chữ ký X-Hub-Signature-256 bằng FACEBOOK_APP_SECRET.
 * - Bỏ qua bình luận do chính Fanpage (chủ quán) trả lời.
 * - Che PII trước khi gọi AI hai tầng (/api/parse-order) kèm nội dung bài đăng gốc -> tự động tạo đơn & chống trùng.
 */
export async function POST(request: NextRequest) {
  const config = getFacebookAppConfig();
  if (!config) {
    return NextResponse.json({ error: "Meta App chưa cấu hình" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyMetaWebhookSignature(rawBody, signature, config.appSecret)) {
    return NextResponse.json({ error: "Invalid X-Hub-Signature-256" }, { status: 403 });
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (payload.object !== "page" || !Array.isArray(payload.entry)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  let processed = 0;
  let createdOrders = 0;

  for (const entry of payload.entry) {
    const pageId = entry.id;
    if (!pageId || !Array.isArray(entry.changes)) continue;

    const binding = getLivePageBinding(pageId);
    if (!binding) continue;

    for (const change of entry.changes) {
      if (change.field !== "feed" || !change.value) continue;
      const val = change.value;
      if (val.item !== "comment" || val.verb !== "add") continue;
      const message = val.message?.trim();
      const postId = val.post_id?.trim();
      if (!message || !postId) continue;

      // Bỏ qua bình luận do chính Fanpage (chủ quán) đăng
      if (val.from?.id && val.from.id === pageId) continue;

      let postCtx = getLivePostContext(postId);
      if (!postCtx && binding.pageAccessToken) {
        const fetchedMsg = await fetchFacebookPostMessage(postId, binding.pageAccessToken);
        if (fetchedMsg) {
          postCtx = { message: fetchedMsg, sourceName: binding.pageName };
          registerLivePostContext(postId, postCtx);
        }
      }

      const author = val.from?.name?.trim() || "Khách Facebook";
      const { maskedText } = maskPIIBeforeAI(`${author}: ${message}`);
      const batchId = `social-${postId}`;
      const titleExcerpt = (postCtx?.message || binding.pageName).split("\n")[0].slice(0, 28);

      const fbUid = binding.sellerId.startsWith("fb:")
        ? binding.sellerId.slice("fb:".length)
        : "";

      const internalReq = new NextRequest(new URL("/api/parse-order", request.url), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(fbUid ? { Cookie: `${FB_UID_COOKIE}=${fbUid}` } : {}),
        },
        body: JSON.stringify({
          gateType: "CONDO",
          mode: "live",
          merchantProfile: "AUTO",
          postContent: postCtx?.message,
          maskedText,
          postId: batchId,
          batch: {
            id: batchId,
            label: `${binding.pageName} · ${titleExcerpt}`,
            kind: "POST",
          },
        }),
      });

      const res = await handleParseOrder(internalReq);
      const data = await res.json().catch(() => ({}));
      processed += 1;
      if (Array.isArray((data as { orders?: unknown[] }).orders)) {
        createdOrders += (data as { orders: unknown[] }).orders.length;
      }
    }
  }

  return NextResponse.json({ ok: true, processed, createdOrders });
}
