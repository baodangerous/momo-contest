import { NextRequest, NextResponse } from "next/server";
import {
  FB_TOKEN_COOKIE,
  getFacebookAppConfig,
  listFacebookPagePosts,
  listFacebookPostComments,
} from "@/lib/facebook-graph";
import { listMockFacebookPosts } from "@/lib/mock-facebook";

/**
 * GET ?action=status            → Facebook thật đã cấu hình / đã đăng nhập chưa
 * GET ?action=posts&mode=mock   → danh sách bài viết (giả lập hoặc thật)
 * GET ?action=comments&postId=  → bình luận của một bài (chỉ cần cho dữ liệu thật)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action") ?? "status";
  const token = request.cookies.get(FB_TOKEN_COOKIE)?.value;

  if (action === "status") {
    return NextResponse.json({
      liveAvailable: Boolean(getFacebookAppConfig()),
      liveConnected: Boolean(token),
    });
  }

  const wantsLive = params.get("mode") === "live";

  if (action === "posts") {
    if (!wantsLive) return NextResponse.json({ mode: "MOCK", posts: listMockFacebookPosts() });
    if (!token) return NextResponse.json({ error: "Chưa đăng nhập Facebook" }, { status: 401 });
    try {
      return NextResponse.json({ mode: "LIVE", posts: await listFacebookPagePosts(token) });
    } catch (err) {
      return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status: 502 });
    }
  }

  if (action === "comments") {
    const postId = params.get("postId") ?? "";
    if (!wantsLive) {
      const post = listMockFacebookPosts().find((p) => p.id === postId);
      return NextResponse.json({ comments: post?.comments ?? [] });
    }
    if (!token) return NextResponse.json({ error: "Chưa đăng nhập Facebook" }, { status: 401 });
    try {
      return NextResponse.json({ comments: await listFacebookPostComments(token, postId) });
    } catch (err) {
      return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status: 502 });
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
