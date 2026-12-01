import { NextRequest, NextResponse } from "next/server";
import {
  FB_NAME_COOKIE,
  FB_SCOPES,
  FB_TOKEN_COOKIE,
  FB_UID_COOKIE,
  getFacebookAppConfig,
  listFacebookPagePostsWithMeta,
  listFacebookPostComments,
  listManagedPages,
  subscribePageToFeedWebhook,
} from "@/lib/facebook-graph";
import { listMockFacebookPosts } from "@/lib/mock-facebook";
import {
  registerLivePageBinding,
  registerLivePostContext,
} from "@/lib/server-store";
import { getSellerScope } from "@/lib/tenant";

/**
 * GET ?action=status            → Facebook thật đã cấu hình / đã đăng nhập chưa (+ thông tin user từ cookie)
 * GET ?action=posts&mode=live   → danh sách bài viết thật trên các Fanpage user quản lý + metadata quyền
 * GET ?action=posts&mode=mock   → danh sách bài viết giả lập (chỉ dùng cho chế độ Demo)
 * GET ?action=comments&postId=  → bình luận của một bài
 * POST { action: "subscribe_webhooks" } → đăng ký Meta Feed Webhook real-time cho các Fanpage đã kết nối
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action") ?? "status";
  const token = request.cookies.get(FB_TOKEN_COOKIE)?.value;
  const uid = request.cookies.get(FB_UID_COOKIE)?.value;
  const name = request.cookies.get(FB_NAME_COOKIE)?.value;

  if (action === "status") {
    const appCfg = getFacebookAppConfig();
    return NextResponse.json({
      liveAvailable: Boolean(appCfg),
      liveConnected: Boolean(token && uid),
      user: token && uid ? { id: uid, name: name || "Facebook" } : null,
      configuredScopes: FB_SCOPES,
      usesBusinessConfig: Boolean(appCfg?.configId),
    });
  }

  const wantsLive = params.get("mode") === "live";

  if (action === "posts") {
    if (!wantsLive) {
      return NextResponse.json({
        mode: "MOCK",
        posts: listMockFacebookPosts(),
        pages: [],
        grantedPermissions: [],
        missingPermissions: [],
      });
    }
    if (!token) {
      return NextResponse.json(
        { error: "Phiên Facebook đã hết hạn hoặc chưa đăng nhập. Hãy kết nối lại Facebook." },
        { status: 401 }
      );
    }
    try {
      const { sellerId } = getSellerScope(request, "live");
      const [result, managedPages] = await Promise.all([
        listFacebookPagePostsWithMeta(token),
        listManagedPages(token),
      ]);

      // Lưu ánh xạ pageId -> sellerId & postId -> nội dung bài đăng để Webhook Meta real-time dùng ngay
      const now = new Date().toISOString();
      for (const page of managedPages) {
        registerLivePageBinding({
          pageId: page.id,
          pageName: page.name,
          sellerId,
          pageAccessToken: page.access_token,
          updatedAt: now,
        });
      }
      for (const post of result.posts) {
        registerLivePostContext(post.id, {
          message: post.message,
          sourceName: post.sourceName,
          permalink: post.permalink,
        });
      }

      return NextResponse.json({ mode: "LIVE", ...result });
    } catch (err) {
      return NextResponse.json(
        { error: String(err instanceof Error ? err.message : err) },
        { status: 502 }
      );
    }
  }

  if (action === "comments") {
    const postId = params.get("postId") ?? "";
    if (!postId) {
      return NextResponse.json({ error: "Thiếu mã bài viết (postId)" }, { status: 400 });
    }
    if (!wantsLive) {
      const post = listMockFacebookPosts().find((p) => p.id === postId);
      return NextResponse.json({ comments: post?.comments ?? [] });
    }
    if (!token) {
      return NextResponse.json(
        { error: "Phiên Facebook đã hết hạn hoặc chưa đăng nhập." },
        { status: 401 }
      );
    }
    try {
      return NextResponse.json({
        comments: await listFacebookPostComments(token, postId),
      });
    } catch (err) {
      return NextResponse.json(
        { error: String(err instanceof Error ? err.message : err) },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(FB_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ error: "Chưa đăng nhập Facebook" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  if ((body as { action?: string }).action !== "subscribe_webhooks") {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const { sellerId } = getSellerScope(request, "live");
  const pages = await listManagedPages(token);
  const now = new Date().toISOString();
  const results = await Promise.all(
    pages.map(async (page) => {
      registerLivePageBinding({
        pageId: page.id,
        pageName: page.name,
        sellerId,
        pageAccessToken: page.access_token,
        updatedAt: now,
      });
      const sub = await subscribePageToFeedWebhook(page.id, page.access_token);
      return { pageId: page.id, pageName: page.name, ...sub };
    })
  );

  return NextResponse.json({ ok: true, subscriptions: results });
}
