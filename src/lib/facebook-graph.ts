import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  FacebookPageSummary,
  SocialComment,
  SocialPost,
} from "@/features/connect/types";

/**
 * Kết nối Facebook thật (Graph API). Chỉ bật khi có FACEBOOK_APP_ID và FACEBOOK_APP_SECRET.
 *
 * Luồng chuẩn Fanpage:
 * 1. OAuth dialog xin quyền đọc Fanpage: pages_show_list, pages_read_engagement, pages_read_user_content.
 * 2. Đổi code -> short-lived token -> long-lived user token (~60 ngày).
 * 3. Gọi /me/accounts lấy danh sách Fanpage & Page Access Token riêng của từng Fanpage.
 * 4. Dùng Page Access Token gọi /{page-id}/posts và /{post-id}/comments để đọc bài viết & bình luận đặt món.
 *
 * Ghi chú:
 * - Meta đã gỡ Groups API (Graph API v19, 2024), nên bài trong NHÓM không đọc được qua API:
 *   bài trong nhóm được đồng bộ bằng tiện ích Chrome (thư mục extension/).
 * - Ở chế độ Development của Meta App, chỉ tài khoản có vai trò (Admin/Developer/Tester) mới đăng nhập được;
 *   muốn mở cho người bán bất kỳ cần chuyển App sang Live và hoàn tất App Review cho các quyền Fanpage.
 */

export const REQUIRED_PAGE_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_read_user_content",
] as const;

export const FB_SCOPES: string[] = process.env.FACEBOOK_SCOPES
  ? process.env.FACEBOOK_SCOPES.split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  : ["public_profile", ...REQUIRED_PAGE_SCOPES];

export const FB_TOKEN_COOKIE = "tt_fb_token";
export const FB_UID_COOKIE = "tt_fb_uid";
export const FB_NAME_COOKIE = "tt_fb_name";
export const FB_STATE_COOKIE = "tt_fb_state";

const GRAPH_TIMEOUT_MS = 15_000;
const DEFAULT_GRAPH_VERSION = "v21.0";

export function getFacebookAppConfig(): {
  appId: string;
  appSecret: string;
  configId?: string;
} | null {
  const appId = process.env.FACEBOOK_APP_ID?.trim();
  const appSecret = process.env.FACEBOOK_APP_SECRET?.trim();
  const configId = process.env.FACEBOOK_CONFIG_ID?.trim() || undefined;
  return appId && appSecret ? { appId, appSecret, configId } : null;
}

function graphVersion(): string {
  return process.env.FACEBOOK_GRAPH_VERSION?.trim() || DEFAULT_GRAPH_VERSION;
}

function graphBase(): string {
  return `https://graph.facebook.com/${graphVersion()}`;
}

export function facebookRedirectUri(request: Request): string {
  return (
    process.env.FACEBOOK_REDIRECT_URI?.trim() ||
    new URL("/api/auth/facebook/callback", request.url).toString()
  );
}

export function facebookDialogUrl(): string {
  return `https://www.facebook.com/${graphVersion()}/dialog/oauth`;
}

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${graphBase()}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = (data as { error?: { message?: string; code?: number; type?: string } })?.error;
    const message = errObj?.message ?? res.statusText;
    const code = errObj?.code ? ` (code ${errObj.code})` : "";
    throw new Error(`Facebook Graph ${res.status}${code}: ${message}`);
  }
  return data as T;
}

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; expiresIn: number }> {
  const config = getFacebookAppConfig();
  if (!config) throw new Error("Chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET");
  const shortData = await graphGet<{ access_token: string; expires_in?: number }>(
    "oauth/access_token",
    {
      client_id: config.appId,
      client_secret: config.appSecret,
      redirect_uri: redirectUri,
      code,
    }
  );

  // Tự động đổi sang long-lived User Access Token (~60 ngày) để người bán không phải đăng nhập lại mỗi giờ
  try {
    const longData = await graphGet<{ access_token: string; expires_in?: number }>(
      "oauth/access_token",
      {
        grant_type: "fb_exchange_token",
        client_id: config.appId,
        client_secret: config.appSecret,
        fb_exchange_token: shortData.access_token,
      }
    );
    if (longData.access_token) {
      return {
        accessToken: longData.access_token,
        expiresIn: longData.expires_in ?? 60 * 24 * 60 * 60,
      };
    }
  } catch (err) {
    console.warn("Long-lived token exchange skipped, using short-lived token:", err);
  }

  return {
    accessToken: shortData.access_token,
    expiresIn: shortData.expires_in ?? 2 * 60 * 60,
  };
}

export async function getFacebookUserProfile(
  userToken: string
): Promise<{ id: string; name: string }> {
  const me = await graphGet<{ id?: string; name?: string }>("me", {
    fields: "id,name",
    access_token: userToken,
  });
  if (!me.id) throw new Error("Facebook không trả về ID tài khoản");
  return {
    id: me.id,
    name: me.name ?? "Tài khoản Facebook",
  };
}

export async function getFacebookUserName(userToken: string): Promise<string> {
  const profile = await getFacebookUserProfile(userToken);
  return profile.name;
}

export async function getGrantedPermissions(userToken: string): Promise<string[]> {
  try {
    const data = await graphGet<{
      data?: Array<{ permission: string; status: string }>;
    }>("me/permissions", { access_token: userToken });
    return (data.data ?? [])
      .filter((p) => p.status === "granted")
      .map((p) => p.permission);
  } catch {
    return [];
  }
}

interface ManagedPage {
  id: string;
  name: string;
  access_token: string;
  followers_count?: number;
  picture?: { data?: { url?: string } };
}

export async function listManagedPages(userToken: string): Promise<ManagedPage[]> {
  const pages: ManagedPage[] = [];
  let after: string | undefined;
  try {
    for (let i = 0; i < 5; i++) {
      const data = await graphGet<{
        data?: ManagedPage[];
        paging?: { cursors?: { after?: string }; next?: string };
      }>("me/accounts", {
        fields: "id,name,access_token,followers_count,picture.type(small)",
        limit: "50",
        access_token: userToken,
        ...(after ? { after } : {}),
      });
      if (Array.isArray(data.data)) {
        pages.push(...data.data.filter((p) => p.id && p.access_token));
      }
      after = data.paging?.cursors?.after;
      if (!data.paging?.next || !after) break;
    }
  } catch (err) {
    console.warn("listManagedPages failed:", err);
  }
  return pages;
}

export function toPageSummaries(pages: ManagedPage[]): FacebookPageSummary[] {
  return pages.map((p) => ({
    id: p.id,
    name: p.name,
    followersCount: p.followers_count,
    avatarUrl: p.picture?.data?.url,
  }));
}

interface GraphPost {
  id: string;
  message?: string;
  story?: string;
  created_time: string;
  permalink_url?: string;
  full_picture?: string;
  comments?: { summary?: { total_count?: number } };
  reactions?: { summary?: { total_count?: number } };
}

export interface LivePostsResult {
  posts: SocialPost[];
  pages: FacebookPageSummary[];
  grantedPermissions: string[];
  missingPermissions: string[];
  warning?: string;
}

/**
 * Lấy toàn bộ bài viết thật từ các Fanpage mà tài khoản Facebook đang đăng nhập quản lý.
 * Trả kèm danh sách Fanpage, quyền đã cấp / còn thiếu để giao diện hướng dẫn rõ ràng nếu thiếu quyền.
 */
export async function listFacebookPagePostsWithMeta(
  userToken: string,
  preloadedPages?: ManagedPage[]
): Promise<LivePostsResult> {
  const [grantedPermissions, pages] = await Promise.all([
    getGrantedPermissions(userToken),
    preloadedPages ? Promise.resolve(preloadedPages) : listManagedPages(userToken),
  ]);

  const grantedSet = new Set(grantedPermissions);
  const missingPermissions = REQUIRED_PAGE_SCOPES.filter((s) => !grantedSet.has(s));
  const pageSummaries = toPageSummaries(pages);

  const pageErrors: string[] = [];

  // 1) Đọc song song bài viết trên tất cả Fanpage user quản lý
  const pagePostsPromise: Promise<SocialPost[]> =
    pages.length > 0
      ? Promise.all(
          pages.map(async (page) => {
            try {
              const data = await graphGet<{ data?: GraphPost[] }>(`${page.id}/posts`, {
                fields:
                  "id,message,story,created_time,permalink_url,full_picture,comments.summary(true).limit(0),reactions.summary(true).limit(0)",
                limit: "30",
                access_token: page.access_token,
              });
              return (data.data ?? [])
                .filter((p) => Boolean(p.message?.trim() || p.story?.trim() || p.full_picture))
                .map<SocialPost>((p) => ({
                  id: p.id,
                  platform: "FACEBOOK",
                  sourceType: "PAGE",
                  sourceName: page.name,
                  pageId: page.id,
                  sourceDetail:
                    typeof page.followers_count === "number"
                      ? `Fanpage · ${page.followers_count.toLocaleString("vi-VN")} người theo dõi`
                      : "Fanpage",
                  message: (
                    p.message ??
                    p.story ??
                    (p.full_picture ? "Bài đăng hình ảnh trên Fanpage" : "")
                  ).trim(),
                  createdAt: p.created_time,
                  permalink: p.permalink_url,
                  imageUrl: p.full_picture,
                  commentCount: p.comments?.summary?.total_count ?? 0,
                  reactionCount: p.reactions?.summary?.total_count ?? 0,
                  importedVia: "GRAPH_API",
                  autoSync: true,
                }));
            } catch (err) {
              pageErrors.push(
                `${page.name}: ${err instanceof Error ? err.message : String(err)}`
              );
              return [];
            }
          })
        ).then((lists) => lists.flat())
      : Promise.resolve([]);

  // 2) Đọc song song bài viết trên Trang cá nhân nếu người dùng đã cấp quyền user_posts (thử me/posts, fallback me/feed)
  const profilePostsPromise: Promise<SocialPost[]> = grantedSet.has("user_posts")
    ? (async () => {
        try {
          const postFields =
            "id,message,story,created_time,permalink_url,full_picture,comments.summary(true).limit(0),reactions.summary(true).limit(0)";
          const [postsData, userName] = await Promise.all([
            graphGet<{ data?: GraphPost[] }>("me/posts", {
              fields: postFields,
              limit: "25",
              access_token: userToken,
            }).catch(() => ({ data: [] as GraphPost[] })),
            getFacebookUserName(userToken),
          ]);
          let rawList = postsData.data ?? [];
          if (rawList.length === 0) {
            const feedData = await graphGet<{ data?: GraphPost[] }>("me/feed", {
              fields: postFields,
              limit: "25",
              access_token: userToken,
            }).catch(() => ({ data: [] as GraphPost[] }));
            rawList = feedData.data ?? [];
          }
          return rawList
            .filter((p) => Boolean(p.message?.trim() || p.story?.trim() || p.full_picture))
            .map<SocialPost>((p) => ({
              id: p.id,
              platform: "FACEBOOK",
              sourceType: "PROFILE",
              sourceName: userName,
              sourceDetail: "Trang cá nhân",
              message: (
                p.message ??
                p.story ??
                (p.full_picture ? "Bài đăng hình ảnh trên trang cá nhân" : "")
              ).trim(),
              createdAt: p.created_time,
              permalink: p.permalink_url,
              imageUrl: p.full_picture,
              commentCount: p.comments?.summary?.total_count ?? 0,
              reactionCount: p.reactions?.summary?.total_count ?? 0,
              importedVia: "GRAPH_API",
              autoSync: true,
            }));
        } catch {
          return [];
        }
      })()
    : Promise.resolve([]);

  const [pagePosts, profilePosts] = await Promise.all([pagePostsPromise, profilePostsPromise]);
  const posts = [...pagePosts, ...profilePosts].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  let warning: string | undefined;
  if (pages.length > 0) {
    if (missingPermissions.length > 0) {
      warning = `Tài khoản thiếu quyền Fanpage: ${missingPermissions.join(", ")}. Bấm "Cấp lại quyền Fanpage" để đọc đầy đủ bài viết và bình luận.`;
    } else if (pageErrors.length > 0 && pagePosts.length === 0 && profilePosts.length === 0) {
      warning = `Không đọc được bài từ Fanpage (${pageErrors[0]}). Kiểm tra lại quyền pages_read_engagement trên Meta App.`;
    }
  } else if (profilePosts.length === 0) {
    if (!grantedSet.has("pages_show_list")) {
      warning =
        "Tài khoản Facebook chưa cấp quyền đọc danh sách Fanpage (pages_show_list). Hãy bấm \"Cấp lại quyền Fanpage\" hoặc dùng đồng bộ Nhóm/Trang cá nhân.";
    } else {
      warning =
        "Tài khoản Facebook này chưa quản lý Fanpage nào (hoặc chưa tick chọn Fanpage). Bạn có thể chọn tab Trang cá nhân hoặc Nhóm Facebook ngay bên dưới.";
    }
  }

  return {
    posts,
    pages: pageSummaries,
    grantedPermissions,
    missingPermissions,
    warning,
  };
}

export async function listFacebookPagePosts(userToken: string): Promise<SocialPost[]> {
  const result = await listFacebookPagePostsWithMeta(userToken);
  return result.posts;
}

interface GraphComment {
  id: string;
  message?: string;
  created_time: string;
  from?: { id?: string; name?: string };
}

/**
 * Đọc bình luận của một bài viết trên Fanpage qua Graph API.
 * - postId trên Fanpage có dạng "{pageId}_{postId}": dùng đúng Page Access Token của Fanpage đó.
 * - Tự động bỏ qua bình luận do chính Fanpage (chủ quán) trả lời để không tạo đơn ảo từ câu trả lời của quán.
 */
export async function listFacebookPostComments(
  userToken: string,
  postId: string
): Promise<SocialComment[]> {
  const pageId = postId.split("_")[0];
  const pages = await listManagedPages(userToken);
  const page = pages.find((p) => p.id === pageId);
  const accessToken = page?.access_token ?? userToken;
  const selfOwnerId = page
    ? page.id
    : (await getFacebookUserProfile(userToken).catch(() => null))?.id;

  const comments: SocialComment[] = [];
  let after: string | undefined;
  let anonymousSeq = 0;

  // Tối đa 5 trang × 100 bình luận để một bài viết không làm request quá lâu
  for (let i = 0; i < 5; i++) {
    const data = await graphGet<{
      data?: GraphComment[];
      paging?: { cursors?: { after?: string }; next?: string };
    }>(`${postId}/comments`, {
      fields: "id,message,created_time,from{id,name}",
      filter: "stream",
      order: "chronological",
      limit: "100",
      access_token: accessToken,
      ...(after ? { after } : {}),
    });

    for (const c of data.data ?? []) {
      const text = c.message?.trim();
      if (!text) continue;
      // Bỏ qua bình luận / phản hồi của chính Fanpage hoặc chủ bài đăng cá nhân
      if (selfOwnerId && c.from?.id && c.from.id === selfOwnerId) continue;

      const authorName = c.from?.name?.trim();
      comments.push({
        id: c.id,
        // Meta chỉ trả tên người bình luận khi app có Business Verification / quyền phù hợp;
        // nếu không có tên thì đánh số riêng từng khách để chống nhầm lẫn giữa các khách
        author: authorName || `Khách #${++anonymousSeq}`,
        text,
        createdAt: c.created_time,
      });
    }

    after = data.paging?.cursors?.after;
    if (!data.paging?.next || !after) break;
  }

  return comments;
}

/**
 * Xác thực chữ ký X-Hub-Signature-256 của Meta Webhook bằng FACEBOOK_APP_SECRET.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const providedHex = signatureHeader.slice("sha256=".length).trim();
  const expectedHex = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const a = Buffer.from(providedHex, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Đăng ký nhận sự kiện feed (bình luận mới real-time) cho một Fanpage qua Graph API.
 * Yêu cầu quyền pages_manage_metadata; nếu chưa có quyền sẽ trả về false an toàn mà không làm lỗi luồng đọc bài.
 */
export async function subscribePageToFeedWebhook(
  pageId: string,
  pageAccessToken: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const url = new URL(`${graphBase()}/${pageId}/subscribed_apps`);
    url.searchParams.set("subscribed_fields", "feed");
    url.searchParams.set("access_token", pageAccessToken);
    const res = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as { error?: { message?: string } })?.error?.message ?? res.statusText;
      return { ok: false, error: msg };
    }
    return { ok: Boolean((data as { success?: boolean }).success) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Đọc nội dung gốc của 1 bài đăng trên Fanpage (dùng khi Webhook báo bình luận mới mà server chưa cache bài đó). */
export async function fetchFacebookPostMessage(
  postId: string,
  pageAccessToken: string
): Promise<string | null> {
  try {
    const data = await graphGet<{ message?: string; story?: string }>(postId, {
      fields: "message,story",
      access_token: pageAccessToken,
    });
    return (data.message ?? data.story ?? "").trim() || null;
  } catch {
    return null;
  }
}
