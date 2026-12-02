import type { SocialPost, TinTingSession } from "@/features/connect/types";

const SESSION_KEY = "tinting.session.v1";

export function loadSession(): TinTingSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TinTingSession;
    return parsed?.momoUser ? { ...parsed, connections: parsed.connections ?? [] } : null;
  } catch {
    return null;
  }
}

export function saveSession(session: TinTingSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ (chế độ ẩn danh / hết dung lượng)
  }
}

const PRICE = /\b\d{2,3}\s?k\b|\b\d{2,3}[.,]?000\s?(đ|d|vnđ)?\b/i;
const SELLING_WORDS =
  /(chốt đơn|chốt|giao|ship|order|đặt|menu|còn \d+ suất|comment món|comment số lượng|\/hộp|\/ly|\/phần)/gi;
const NOT_SELLING = /(tuyển|nghỉ|thông báo nghỉ|cảm ơn|check.?in|sinh nhật)/i;

/**
 * Gợi ý bài nào là bài bán hàng để người bán tick nhanh: bài có giá tiền và từ khóa đặt/giao/chốt.
 * Chỉ là gợi ý, người bán vẫn tự chọn.
 */
export function looksLikeSellingPost(post: SocialPost): boolean {
  const text = post.message ?? "";
  const hasPrice = PRICE.test(text);
  const keywordHits = (text.match(SELLING_WORDS) ?? []).length;
  if (NOT_SELLING.test(text) && !hasPrice) return false;
  return (hasPrice && keywordHits >= 1) || keywordHits >= 3;
}

export function relativeTime(iso: string, now: number = Date.now()): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "Vừa xong";
  const diffMin = Math.max(0, Math.round((now - ts) / 60_000));
  if (diffMin < 1) return "Vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const hours = Math.round(diffMin / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Hôm qua";
  if (days < 7) return `${days} ngày trước`;
  return new Date(ts).toLocaleDateString("vi-VN");
}

export function postExcerpt(message: string, max = 60): string {
  const firstLine = (message ?? "").split("\n")[0].replace(/[^\p{L}\p{N}\s.,:+&/%-]/gu, "").trim();
  return firstLine.length > max ? `${firstLine.slice(0, max - 1)}…` : firstLine;
}

export function shortSourceName(post: SocialPost): string {
  if (post.sourceType === "PROFILE") return "Trang cá nhân";
  const name = (post.sourceName ?? "Facebook").split("—")[0].trim() || "Facebook";
  return name.length > 26 ? `${name.slice(0, 25)}…` : name;
}
