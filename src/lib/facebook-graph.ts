import type { SocialComment, SocialPost } from "@/features/connect/types";

/**
 * Kết nối Facebook thật (Graph API). Chỉ bật khi có FACEBOOK_APP_ID và FACEBOOK_APP_SECRET.
 *
 * Phạm vi đọc được: bài trên các Trang (fanpage) mà người bán quản lý, cùng bình luận của các bài đó.
 * Meta đã gỡ Groups API (Graph API v19, 2024), nên bài trong NHÓM không đọc được qua API:
 * bài trong nhóm được đồng bộ bằng tiện ích Chrome (thư mục extension/).
 *
 * Quyền cần xin: pages_show_list, pages_read_engagement, pages_read_user_content.
 * Ở chế độ Development của Meta App, chỉ tài khoản admin/tester của app đăng nhập được;
 * muốn cho người bán bất kỳ dùng thì phải qua App Review của Meta.
 */

export const FB_SCOPES = process.env.FACEBOOK_SCOPES
  ? process.env.FACEBOOK_SCOPES.split(",").map((s) => s.trim()).filter(Boolean)
  : ["public_profile"];
export const FB_TOKEN_COOKIE = "tt_fb_token";
export const FB_STATE_COOKIE = "tt_fb_state";

const GRAPH_TIMEOUT_MS = 15_000;

export function getFacebookAppConfig(): { appId: string; appSecret: string } | null {
  const appId = process.env.FACEBOOK_APP_ID?.trim();
  const appSecret = process.env.FACEBOOK_APP_SECRET?.trim();
  return appId && appSecret ? { appId, appSecret } : null;
}

function graphBase(): string {
  const version = process.env.FACEBOOK_GRAPH_VERSION?.trim();
  return version ? `https://graph.facebook.com/${version}` : "https://graph.facebook.com";
}

export function facebookRedirectUri(request: Request): string {
  return (
    process.env.FACEBOOK_REDIRECT_URI?.trim() ||
    new URL("/api/auth/facebook/callback", request.url).toString()
  );
}

export function facebookDialogUrl(): string {
  const version = process.env.FACEBOOK_GRAPH_VERSION?.trim();
  return version
    ? `https://www.facebook.com/${version}/dialog/oauth`
    : "https://www.facebook.com/dialog/oauth";
}

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${graphBase()}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS), cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (data as { error?: { message?: string } })?.error?.message ?? res.statusText;
    throw new Error(`Facebook Graph ${res.status}: ${message}`);
  }
  return data as T;
}

export async function exchangeCodeForToken(code: string, redirectUri: string): Promise<string> {
  const config = getFacebookAppConfig();
  if (!config) throw new Error("Chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET");
  const data = await graphGet<{ access_token: string }>("oauth/access_token", {
    client_id: config.appId,
    client_secret: config.appSecret,
    redirect_uri: redirectUri,
    code,
  });
  return data.access_token;
}

export async function getFacebookUserName(userToken: string): Promise<string> {
  const me = await graphGet<{ name?: string }>("me", { fields: "name", access_token: userToken });
  return me.name ?? "Tài khoản Facebook";
}

interface ManagedPage {
  id: string;
  name: string;
  access_token: string;
  followers_count?: number;
}

async function listManagedPages(userToken: string): Promise<ManagedPage[]> {
  const data = await graphGet<{ data: ManagedPage[] }>("me/accounts", {
    fields: "id,name,access_token,followers_count",
    access_token: userToken,
  });
  return data.data ?? [];
}

interface GraphPost {
  id: string;
  message?: string;
  created_time: string;
  permalink_url?: string;
  full_picture?: string;
  comments?: { summary?: { total_count?: number } };
  reactions?: { summary?: { total_count?: number } };
}

export async function listFacebookPagePosts(userToken: string): Promise<SocialPost[]> {
  const pages = await listManagedPages(userToken);
  const perPage = await Promise.all(
    pages.map(async (page) => {
      const data = await graphGet<{ data: GraphPost[] }>(`${page.id}/posts`, {
        fields:
          "id,message,created_time,permalink_url,full_picture,comments.summary(true).limit(0),reactions.summary(true).limit(0)",
        limit: "25",
        access_token: page.access_token,
      });
      return (data.data ?? [])
        .filter((p) => p.message)
        .map<SocialPost>((p) => ({
          id: p.id,
          platform: "FACEBOOK",
          sourceType: "PAGE",
          sourceName: page.name,
          sourceDetail:
            typeof page.followers_count === "number"
              ? `Trang · ${page.followers_count.toLocaleString("vi-VN")} người theo dõi`
              : "Trang",
          message: p.message ?? "",
          createdAt: p.created_time,
          permalink: p.permalink_url,
          imageUrl: p.full_picture,
          commentCount: p.comments?.summary?.total_count ?? 0,
          reactionCount: p.reactions?.summary?.total_count ?? 0,
        }));
    })
  );
  return perPage.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

interface GraphComment {
  id: string;
  message?: string;
  created_time: string;
  from?: { name?: string };
}

/** postId của bài trên Trang có dạng "{pageId}_{postId}": dùng token của đúng Trang đó để đọc bình luận. */
export async function listFacebookPostComments(
  userToken: string,
  postId: string
): Promise<SocialComment[]> {
  const pageId = postId.split("_")[0];
  const page = (await listManagedPages(userToken)).find((p) => p.id === pageId);
  if (!page) throw new Error("Không tìm thấy Trang của bài viết trong tài khoản đã kết nối");

  const comments: SocialComment[] = [];
  let after: string | undefined;
  // Tối đa 5 trang × 100 bình luận để một bài viết không làm request quá lâu
  for (let i = 0; i < 5; i++) {
    const data = await graphGet<{
      data: GraphComment[];
      paging?: { cursors?: { after?: string }; next?: string };
    }>(`${postId}/comments`, {
      fields: "id,message,created_time,from{name}",
      filter: "stream",
      order: "chronological",
      limit: "100",
      access_token: page.access_token,
      ...(after ? { after } : {}),
    });
    for (const c of data.data ?? []) {
      if (!c.message) continue;
      comments.push({
        id: c.id,
        // Meta chỉ trả tên người bình luận khi họ cho phép; không có thì để "Khách"
        author: c.from?.name ?? "Khách",
        text: c.message,
        createdAt: c.created_time,
      });
    }
    after = data.paging?.cursors?.after;
    if (!data.paging?.next || !after) break;
  }
  return comments;
}
