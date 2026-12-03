import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  FB_TOKEN_COOKIE,
  listFacebookPagePostsWithMeta,
  listFacebookPostComments,
} from "@/lib/facebook-graph";
import type { PostSourceType, SocialComment } from "@/features/connect/types";

const ALLOWED_FB_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "mbasic.facebook.com",
  "web.facebook.com",
  "fb.com",
  "www.fb.com",
  "fb.watch",
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    })
    .trim();
}

function extractMetaTag(html: string, property: string): string {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${escaped}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return "";
}

function parseFacebookPostUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  sourceType: PostSourceType;
  sourceNameHint: string;
  postIdHint: string;
  numericPostId?: string;
} {
  let url: URL;
  try {
    const trimmed = rawUrl.trim();
    url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      valid: false,
      normalizedUrl: rawUrl.trim(),
      sourceType: "GROUP",
      sourceNameHint: "",
      postIdHint: "",
    };
  }

  const host = url.hostname.toLowerCase();
  if (!ALLOWED_FB_HOSTS.has(host)) {
    return {
      valid: false,
      normalizedUrl: url.toString(),
      sourceType: "GROUP",
      sourceNameHint: "",
      postIdHint: "",
    };
  }

  const pathname = url.pathname;
  const search = url.searchParams;

  // 1. Detect sourceType accurately from Facebook URL patterns
  let sourceType: PostSourceType = "PAGE";
  let sourceNameHint = "";

  const groupMatch = pathname.match(/^\/groups\/([^/]+)/i);
  if (groupMatch) {
    sourceType = "GROUP";
    const slug = decodeURIComponent(groupMatch[1]);
    sourceNameHint = /^\d+$/.test(slug) ? `Nhóm Facebook #${slug.slice(-6)}` : slug.replace(/[._-]+/g, " ");
  } else if (
    /^\/profile\.php/i.test(pathname) ||
    /^\/permalink\.php/i.test(pathname) ||
    /^\/story\.php/i.test(pathname) ||
    search.has("story_fbid") ||
    /^\/[^/]+\/posts\/pfbid/i.test(pathname)
  ) {
    // profile.php / permalink.php / story.php thường là Trang cá nhân (hoặc Page dùng pfbid)
    sourceType = /^\/profile\.php/i.test(pathname) ? "PROFILE" : "PROFILE";
    const slugMatch = pathname.match(/^\/([^/]+)\/posts\//i);
    if (slugMatch && !["permalink.php", "story.php", "profile.php", "share"].includes(slugMatch[1].toLowerCase())) {
      sourceNameHint = decodeURIComponent(slugMatch[1]).replace(/[._-]+/g, " ");
    }
  } else {
    const slugMatch = pathname.match(/^\/([^/]+)/i);
    if (
      slugMatch &&
      !["share", "photo", "photo.php", "watch", "reel", "videos", "permalink.php", "story.php"].includes(
        slugMatch[1].toLowerCase()
      )
    ) {
      sourceNameHint = decodeURIComponent(slugMatch[1]).replace(/[._-]+/g, " ");
    }
  }

  // 2. Extract deterministic postId
  const idMatch =
    pathname.match(/\/posts\/([^/?#]+)/i) ||
    pathname.match(/\/permalink\/(\d+)/i) ||
    pathname.match(/\/videos\/(\d+)/i) ||
    pathname.match(/\/reel\/(\d+)/i) ||
    pathname.match(/\/share\/p\/([^/?#]+)/i);

  const queryId =
    search.get("multi_permalinks") ||
    search.get("story_fbid") ||
    search.get("fbid") ||
    undefined;

  const rawId = idMatch?.[1] || queryId;
  const numericPostId = rawId && /^\d+$/.test(rawId) ? rawId : undefined;
  const prefix = sourceType === "GROUP" ? "group" : sourceType === "PROFILE" ? "profile" : "page";
  const digest = createHash("sha256").update(url.origin + url.pathname + url.search).digest("hex").slice(0, 10);
  const postIdHint = rawId ? `${prefix}-${rawId.slice(0, 28)}` : `${prefix}-${digest}`;

  return {
    valid: true,
    normalizedUrl: url.toString(),
    sourceType,
    sourceNameHint: sourceNameHint.trim(),
    postIdHint,
    numericPostId,
  };
}

/**
 * POST /api/social/facebook/preview
 * - Nhận link bài viết Facebook (Fanpage, Trang cá nhân hoặc Nhóm Facebook)
 * - Tự phân loại nguồn (PAGE / PROFILE / GROUP) & trích mã bài ổn định
 * - Nếu đã đăng nhập Facebook OAuth & bài thuộc Fanpage/Trang cá nhân có quyền Graph API: trả luôn nội dung thật + bình luận thật!
 * - Ngược lại: thử lấy metadata công khai (og:title / og:description / og:image) an toàn (allowlist facebook.com)
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    url?: string;
    preferredSourceType?: PostSourceType;
  };
  const rawUrl = String(body.url || "").trim();
  if (!rawUrl) {
    return NextResponse.json({ ok: false, error: "Vui lòng dán đường link bài viết Facebook." }, { status: 400 });
  }

  const parsed = parseFacebookPostUrl(rawUrl);
  if (!parsed.valid) {
    return NextResponse.json(
      { ok: false, error: "Đường link không thuộc facebook.com / fb.watch. Hãy kiểm tra lại link bài đăng." },
      { status: 400 }
    );
  }

  const token = request.cookies.get(FB_TOKEN_COOKIE)?.value;

  // 1) Ưu tiên đối chiếu trực tiếp với bài viết LIVE qua Graph API (nếu người dùng đã đăng nhập Facebook OAuth)
  if (token) {
    try {
      const live = await listFacebookPagePostsWithMeta(token);
      const matched = live.posts.find((p) => {
        if (p.permalink && (p.permalink === parsed.normalizedUrl || parsed.normalizedUrl.includes(p.id))) {
          return true;
        }
        if (parsed.numericPostId && (p.id === parsed.numericPostId || p.id.endsWith(`_${parsed.numericPostId}`))) {
          return true;
        }
        return false;
      });
      if (matched) {
        let comments: SocialComment[] = [];
        try {
          comments = await listFacebookPostComments(token, matched.id);
        } catch {
          comments = [];
        }
        return NextResponse.json({
          ok: true,
          via: "graph_api",
          post: {
            id: matched.id,
            sourceType: matched.sourceType,
            sourceName: matched.sourceName,
            sourceDetail: matched.sourceDetail,
            pageId: matched.pageId,
            permalink: matched.permalink || parsed.normalizedUrl,
            message: matched.message,
            imageUrl: matched.imageUrl,
            createdAt: matched.createdAt,
            commentCount: Math.max(matched.commentCount, comments.length),
            reactionCount: matched.reactionCount,
            comments,
          },
        });
      }
    } catch {
      // Bỏ qua lỗi Graph API và chuyển sang đọc metadata công khai
    }
  }

  // 2) Thử lấy OpenGraph metadata công khai (nếu bài đăng để Công khai trên Facebook)
  let ogTitle = "";
  let ogDesc = "";
  let ogImage = "";
  try {
    const res = await fetch(parsed.normalizedUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    const finalHost = new URL(res.url).hostname.toLowerCase();
    if (res.ok && ALLOWED_FB_HOSTS.has(finalHost)) {
      const html = (await res.text()).slice(0, 120_000);
      ogTitle = extractMetaTag(html, "og:title");
      ogDesc = extractMetaTag(html, "og:description");
      ogImage = extractMetaTag(html, "og:image");
    }
  } catch {
    // Bài viết riêng tư / trong nhóm kín / Facebook yêu cầu đăng nhập -> trả gợi ý sạch cho người dùng
  }

  const cleanOgTitle = ogTitle
    .replace(/\s*\|\s*Facebook\s*$/i, "")
    .replace(/\s*-\s*Facebook\s*$/i, "")
    .trim();

  const isGenericFbTitle = /^(facebook|log in or sign up|đăng nhập|error|content not found)$/i.test(
    cleanOgTitle
  );

  const detectedSourceType = body.preferredSourceType || parsed.sourceType;
  const sourceName =
    (!isGenericFbTitle && cleanOgTitle && cleanOgTitle.length <= 72 ? cleanOgTitle : "") ||
    parsed.sourceNameHint ||
    (detectedSourceType === "GROUP"
      ? "Nhóm Facebook"
      : detectedSourceType === "PROFILE"
        ? "Trang cá nhân Facebook"
        : "Fanpage Facebook");

  const message =
    ogDesc && !/log in to facebook|đăng nhập facebook/i.test(ogDesc) ? ogDesc : "";

  return NextResponse.json({
    ok: true,
    via: message ? "public_og" : "url_parsed",
    post: {
      id: parsed.postIdHint,
      sourceType: detectedSourceType,
      sourceName,
      permalink: parsed.normalizedUrl,
      message,
      imageUrl: ogImage && ogImage.startsWith("https://") ? ogImage : undefined,
      createdAt: new Date().toISOString(),
      commentCount: 0,
      reactionCount: 0,
    },
    hint: message
      ? "Đã tự lấy nội dung bài công khai. Bạn có thể bổ sung bình luận hoặc bật Extension để kéo bình luận tự động."
      : "Facebook hạn chế đọc tự động bài trong nhóm kín/cá nhân qua server. Đã tự nhận diện link & loại bài — hãy dán nội dung thực đơn (hoặc bấm Extension trên tab Facebook) để bắt đầu tự động lên đơn.",
  });
}
