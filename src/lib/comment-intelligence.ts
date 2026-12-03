/**
 * Tin Ting Comment Intelligence Engine (Stateful Hybrid Cascade — Tầng 0, 2 & 4)
 *
 * Chạy được đồng thời ở cả Server (Node.js) lẫn Client (Browser) với độ trễ < 5ms:
 *  1. Chuẩn hóa Teencode tiếng Việt + Từ điển học theo từng quán (ShopAliasDictionary)
 *  2. Khử trùng lặp 2 lớp (Exact ID + editHash mutation detection + Fuzzy Overlap Dedupe cho ảnh chụp cuộn)
 *  3. Bộ lọc 7 Ý định nhanh (Fast Intent Gate):
 *     ORDER_NEW | ORDER_AMEND | ORDER_CANCEL | ORDER_REPEAT | PAYMENT_CLAIM | INQUIRY | NOISE
 *     + nhận diện tín hiệu hết món (INVENTORY_SIGNAL) từ chủ quán
 *  4. Công thức Hiệu chuẩn Độ tin cậy Tổng hợp (Composite Calibrated Confidence C_final)
 *     + Chống nhầm số phòng thành số lượng + Rút trích Evidence Spans (Explainable AI)
 *  5. Bộ sinh Thẻ Duyệt 1 Chạm (TriageAction) & Gợi ý trả lời Hỏi đáp (InquiryItem)
 */

import { normalizeCustomerKey } from "@/lib/core-engine";
import type { PostContext } from "@/lib/post-context";
import type {
  CommentIntent,
  ConfidenceBreakdown,
  EvidenceSpan,
  InquiryItem,
  Order,
  OrderItem,
  ShopAliasEntry,
  TriageAction,
} from "@/types/khop";

export interface CanonicalCommentInput {
  id?: string;
  author: string;
  text: string;
  createdAt?: string;
  parentCommentId?: string;
  isPostAuthor?: boolean;
  editHash?: string;
}

export interface ClassifiedCommentResult {
  id: string;
  author: string;
  rawText: string;
  normalizedText: string;
  intent: CommentIntent;
  intentConfidence: number;
  editHash: string;
  isEdited?: boolean;
  isPostAuthor?: boolean;
  suggestedReply?: string;
  soldOutItem?: string;
  amendHint?: {
    setQty?: number;
    addQty?: number;
    addItemText?: string;
  };
}

export interface DedupeResult {
  unique: Array<CanonicalCommentInput & { id: string; editHash: string; isEdited?: boolean }>;
  duplicatesRemoved: number;
  editedDetected: number;
}

export interface CalibratedConfidenceResult {
  calibrated: number;
  tier: "GREEN" | "YELLOW" | "GRAY";
  breakdown: ConfidenceBreakdown;
  reasons: string[];
  evidenceSpans: EvidenceSpan[];
}

/** Hash nhanh & tất định (FNV-1a 32-bit, dùng được cả Browser & Server) */
export function stableTextHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** Bỏ dấu tiếng Việt & chuẩn hóa khoảng trắng để so sánh mờ (Fuzzy Dedupe / Matching) */
export function foldVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BUILTIN_TEENCODE_RULES: Array<[RegExp, string]> = [
  [/\bsbc\b/gi, "sườn bì chả"],
  [/\bsb\b/gi, "sườn bì"],
  [/\btr\.?\s*ốp\b/gi, "trứng ốp la"],
  [/\bko\b/gi, "không"],
  [/\bkhong\b/gi, "không"],
  [/\bhong\b(?=\s+(?:hành|cay|tôm|đá|đường|mỡ|rau|ớt|tiêu|trứng))/gi, "không"],
  [/\bhông\b(?=\s+(?:hành|cay|tôm|đá|đường|mỡ|rau|ớt|tiêu|trứng))/gi, "không"],
  [/\bk\b(?=\s+(?:hành|cay|tôm|đá|đường|mỡ|rau|ớt|tiêu|trứng|lấy|mua))/gi, "không"],
  [/\bkh\b(?=\s+(?:hành|cay|tôm|đá|đường|mỡ|rau|ớt|tiêu|trứng))/gi, "không"],
  [/\bnhiu\b/gi, "nhiêu"],
  [/\bbnhiu\b/gi, "bao nhiêu"],
  [/\bbnh\b/gi, "bao nhiêu"],
  [/\bđc\b/gi, "được"],
  [/\bdc\b/gi, "được"],
  [/\bntn\b/gi, "như thế nào"],
  [/\bts\b(?=\s+(?:trân|châu|đường|đen|oolong|matcha|size|ít|không|full))/gi, "trà sữa"],
  [/\bck\b/gi, "chuyển khoản"],
  [/\bship\s*e\b/gi, "ship em"],
  [/\bcho\s*e\b/gi, "cho em"],
  [/\bgiúp\s*e\b/gi, "giúp em"],
  [/\bdùm\s*e\b/gi, "dùm em"],
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Chuẩn hóa Teencode tiếng Việt + áp dụng Từ điển riêng của quán (ShopAliasDictionary).
 * Từ điển quán được ưu tiên áp dụng trước (sắp theo độ dài giảm dần).
 */
export function normalizeVietnameseSocialText(
  rawText: string,
  shopAliases: ShopAliasEntry[] = []
): string {
  let out = rawText.trim();
  if (!out) return out;

  const sortedAliases = [...shopAliases]
    .filter((a) => a.raw.trim().length >= 2 && a.canonical.trim().length >= 2)
    .sort((a, b) => b.raw.length - a.raw.length);

  for (const entry of sortedAliases) {
    const pattern = new RegExp(`(^|[\\s,.;:!?()\\[\\]])${escapeRegex(entry.raw.trim())}(?=$|[\\s,.;:!?()\\[\\]])`, "gi");
    out = out.replace(pattern, `$1${entry.canonical.trim()}`);
  }

  for (const [re, replacement] of BUILTIN_TEENCODE_RULES) {
    out = out.replace(re, replacement);
  }

  return out.replace(/\s{2,}/g, " ").trim();
}

/** Tính độ tương đồng kết hợp Token Jaccard + Character Bigram Dice ∈ [0, 1] */
export function computeFuzzySimilarity(a: string, b: string): number {
  const fa = foldVietnamese(a);
  const fb = foldVietnamese(b);
  if (!fa || !fb) return 0;
  if (fa === fb) return 1;

  const tokensA = new Set(fa.split(" ").filter(Boolean));
  const tokensB = new Set(fb.split(" ").filter(Boolean));
  let tokenInter = 0;
  for (const t of tokensA) if (tokensB.has(t)) tokenInter += 1;
  const tokenUnion = tokensA.size + tokensB.size - tokenInter;
  const jaccard = tokenUnion > 0 ? tokenInter / tokenUnion : 0;

  const bigrams = (s: string) => {
    const out = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.slice(i, i + 2);
      out.set(bg, (out.get(bg) ?? 0) + 1);
    }
    return out;
  };
  const ba = bigrams(fa);
  const bb = bigrams(fb);
  let bgInter = 0;
  for (const [k, cnt] of ba.entries()) {
    bgInter += Math.min(cnt, bb.get(k) ?? 0);
  }
  const totalBg = Math.max(1, fa.length - 1) + Math.max(1, fb.length - 1);
  const dice = (2 * bgInter) / totalBg;

  return 0.55 * jaccard + 0.45 * dice;
}

/**
 * Khử trùng lặp 2 lớp cho danh sách bình luận đa kênh (Webhook + Extension + Multi-Screenshot + Copy-paste):
 * - Lớp 1: So khớp theo `id` & `editHash` (nếu trùng ID nhưng khác `editHash` -> gắn cờ `isEdited: true`)
 * - Lớp 2: Khử trùng mờ (Similarity >= 0.88 cùng tác giả hoặc tác giả chung từ ảnh chụp cuộn chồng mép)
 */
export function dedupeCanonicalComments(
  incoming: CanonicalCommentInput[],
  existingSnapshots: Array<{ id: string; author: string; text: string; editHash?: string }> = []
): DedupeResult {
  const existingById = new Map<string, { author: string; text: string; editHash: string }>();
  for (const ex of existingSnapshots) {
    existingById.set(ex.id, {
      author: ex.author,
      text: ex.text,
      editHash: ex.editHash || stableTextHash(foldVietnamese(ex.text)),
    });
  }

  const seenExact = new Set<string>();
  const accepted: Array<CanonicalCommentInput & { id: string; editHash: string; isEdited?: boolean }> = [];
  let duplicatesRemoved = 0;
  let editedDetected = 0;

  for (const item of incoming) {
    const cleanText = item.text.trim();
    if (cleanText.length < 1) continue;
    const author = item.author.trim() || "Khách bình luận";
    const folded = foldVietnamese(cleanText);
    const editHash = item.editHash || stableTextHash(folded);
    const id = item.id?.trim() || `cm-${stableTextHash(`${normalizeCustomerKey(author)}|${folded}`)}`;

    // Lớp 1: Exact ID check + mutation detection
    const prevById = existingById.get(id);
    if (prevById) {
      if (prevById.editHash === editHash) {
        duplicatesRemoved += 1;
        continue;
      }
      // Bình luận đã bị khách chỉnh sửa -> KHÔNG bỏ qua mà đánh dấu isEdited!
      editedDetected += 1;
      accepted.push({ ...item, id, author, text: cleanText, editHash, isEdited: true });
      continue;
    }

    const exactKey = `${normalizeCustomerKey(author)}|${editHash}`;
    if (seenExact.has(exactKey)) {
      duplicatesRemoved += 1;
      continue;
    }

    // Lớp 2: Fuzzy Cross-Channel / Overlapping Screenshot Dedupe
    const authKey = normalizeCustomerKey(author);
    const isGenericAuthor = !authKey || authKey.startsWith("khach");
    const isFuzzyDup = [...existingSnapshots, ...accepted].some((other) => {
      const otherAuth = normalizeCustomerKey(other.author);
      const sameAuthor = isGenericAuthor || !otherAuth || otherAuth.startsWith("khach") || authKey === otherAuth;
      if (!sameAuthor) return false;
      return computeFuzzySimilarity(cleanText, other.text) >= 0.88;
    });

    if (isFuzzyDup) {
      duplicatesRemoved += 1;
      continue;
    }

    seenExact.add(exactKey);
    accepted.push({ ...item, id, author, text: cleanText, editHash });
  }

  return { unique: accepted, duplicatesRemoved, editedDetected };
}

// ============================================================================
// TẦNG 2: BỘ LỌC 7 Ý ĐỊNH NHANH (FAST LOCAL INTENT GATE — < 5ms, $0)
// ============================================================================

const ORDER_SIGNAL_FOLDED_RE =
  /(?:\b\d+(?:[.,]\d+)?\s*(?:p|phan|hop|ly|coc|cai|o|to|bat|suat|met|kg|ky|hu|bich|goi|chai|trai|qua|thung|loc|chuc|combo|set)?\s+[a-z]{2,})|\b(cho\s+(?:em|minh|chi|anh|co|chu|m)|lay\s+\d|dat\s+\d|order\s+\d|ship\s+(?:cho|ra|qua|toi)\s+\S|giao\s+(?:cho|ra|qua|toi|luc|\d+h))/i;

const CANCEL_INTENT_FOLDED_RE =
  /\b(huy\s+(?:don|giup|dum|nha|nhe|em|minh|chi|cho)|cho\s+(?:em|minh|chi)\s+huy|thoi\s+(?:khong|ko|k)\s+(?:lay|dat|an)|cancel\s*(?:don|nha|nhe|giup)?|khong\s+lay\s+nua|bo\s+don)\b/i;

const AMEND_INTENT_FOLDED_RE =
  /\b(doi\s+(?:giup|dum|lai|thanh|sang|cho)|sua\s+(?:don|lai|giup|thanh)|them\s+(?:giup|dum|cho)?\s*\d+|cho\s+(?:em|minh|chi)\s+them\s+\d+|bot\s+(?:giup|lai|di)?\s*\d+|tang\s+len\s+\d+|lay\s+them\s+\d+|doi\s+\d+\s*(?:thanh|sang|len)\s*\d+)\b/i;

const REPEAT_INTENT_FOLDED_RE =
  /\b(nhu\s+cu|nhu\s+hom\s+qua|y\s+(?:nhu\s+)?hom\s+qua|giong\s+(?:hom\s+qua|dot\s+truoc|lan\s+truoc)|nhu\s+(?:dot|lan)\s+truoc|mon\s+cu|don\s+cu)\b/i;

const PAYMENT_CLAIM_FOLDED_RE =
  /\b(da\s+(?:ck|chuyen\s*khoan|thanh\s*toan|bank|chuyen\s*tien|momo)|em\s+(?:ck|chuyen\s*khoan|bank)\s+roi|minh\s+(?:ck|chuyen\s*khoan)\s+roi|vua\s+(?:ck|chuyen\s*khoan|bank|chuyen)|check\s+(?:tk|tien|momo)|gui\s+bill)\b/i;

const INQUIRY_INTENT_FOLDED_RE =
  /\b(con\s+.{0,24}(?:khong|ko|k)\b|het\s+chua|gia\s+(?:sao|nhieu|bao\s*nhieu)|bao\s*nhieu\s+(?:tien|1|mot)|may\s+gio\s+(?:giao|ship|co)|co\s+(?:ship|giao)\s+.{0,24}(?:khong|ko|k)|ship\s+.{0,24}(?:bao\s*nhieu|nhieu|khong|ko|k)|ib\s+gia|inbox\s+gia|co\s+ban|mo\s+cua|thuc\s+don|menu\s+dau)\b/i;

const NOISE_INTENT_FOLDED_RE =
  /^(?:cham|hong|un|up|day\s*bai|ok\s*(?:chi|em|nha|nhe|a)?|da\s*(?:ok|vang|chi|cam\s*on)?|cam\s*on.{0,25}|thanks?|tks|ib|inbox|check\s*ib|rep\s*ib|da\s*ib)$/i;

const COMPLIMENT_CHATTER_FOLDED_RE =
  /\b(?:ngon\s*qua|nhin\s*ngon|hap\s*dan\s*qua|xuat\s*sac|quan\s*ngon|chuc\s+(?:quan|chi|shop|em|ban)|ung\s*ho|un\s*mong|dat\s*hang|buon\s*may\s*ban\s*dat)\b/i;

const SOLD_OUT_RE =
  /(?:^|[\s,.;:!?])(hết\s+([a-zà-ỹ0-9\s]{2,28}?)(?:\s+(?:rồi|nha|nhé|ạ|cả\s+nhà|mọi\s+người|nữa)|[.,!]|$)|cháy\s+hàng\s+([a-zà-ỹ0-9\s]{2,28})|ngưng\s+nhận\s+([a-zà-ỹ0-9\s]{2,28}))/i;

function buildSuggestedInquiryReply(rawText: string, postContext?: PostContext): string {
  const folded = foldVietnamese(rawText);
  if (/may\s+gio|khi\s+nao|luc\s+nao|gio\s+(?:giao|ship)/i.test(folded)) {
    const hours = postContext?.deliveryHours || "11h15 – 12h30";
    return `Dạ bếp giao khung giờ ${hours} ạ, bạn nhắn món + tòa/sảnh để bếp chốt luôn nhé!`;
  }
  if (/gia|bao\s*nhieu|nhieu/i.test(folded)) {
    const topItems = (postContext?.menu ?? [])
      .filter((m) => m.unitPrice > 0)
      .slice(0, 3)
      .map((m) => `${m.name} ${Math.round(m.unitPrice / 1000)}k`)
      .join(", ");
    if (topItems) {
      return `Dạ hôm nay bếp có ${topItems}. Bạn muốn lấy mấy phần và giao ở đâu ạ?`;
    }
    return "Dạ giá chi tiết bếp đã ghi ở bài đăng ạ, bạn nhắn món muốn đặt để bếp báo tổng tiền ngay nhé!";
  }
  if (/ship|giao/i.test(folded)) {
    const area = postContext?.deliveryArea || "các tòa trong khu";
    return `Dạ bếp có giao tận ${area} ạ! Bạn nhắn món + tòa/sảnh để bếp ghép chuyến luôn nha.`;
  }
  if (/con|het\s+chua/i.test(folded)) {
    return "Dạ vẫn còn hàng nóng hổi ạ! Bạn đặt mấy phần và giao tới sảnh/tòa nào để bếp giữ phần nhé?";
  }
  return "Dạ cảm ơn bạn đã quan tâm! Bạn nhắn giúp bếp món muốn đặt + điểm nhận để bếp chốt đơn nha.";
}

function extractAmendHint(text: string): ClassifiedCommentResult["amendHint"] {
  const folded = foldVietnamese(text);
  // "đổi giúp em thành 3 hộp" / "đổi 2 -> 3" / "sửa thành 4 phần"
  const setMatch = folded.match(
    /\b(?:doi|sua|tang|giam)(?:\s+(?:giup|dum|lai|cho|em|minh|chi|\d+)){0,4}\s*(?:thanh|sang|len|xuong)\s*(\d{1,2})\b/i
  );
  if (setMatch) {
    return { setQty: Number(setMatch[1]) };
  }
  // "thêm 1 trứng ốp la" / "lấy thêm 2 ly trà tắc"
  const addMatch = text.match(
    /(?:^|[\s,.;:!?])(?:cho\s+(?:em|mình|chị)\s+)?(?:lấy\s+)?thêm(?:\s+(?:giúp|dùm|cho|em))?\s*(\d{1,2})\s*(?:phần|hộp|ly|cái|ổ|tô|bát|suất|quả)?\s*([a-zà-ỹ0-9\s]{2,32})?/i
  );
  if (addMatch) {
    return {
      addQty: Number(addMatch[1]),
      addItemText: addMatch[2]?.trim(),
    };
  }
  return undefined;
}

/**
 * Bộ lọc 7 Ý định nhanh (Fast Local Intent Gate — Tầng 2).
 * Chạy trên chuỗi đã bỏ dấu tiếng Việt (folded) để hỗ trợ cả tiếng Việt có dấu lẫn không dấu
 * và tránh lỗi biên từ ASCII `\b` với các chữ tiếng Việt như `đ`, `ơ`, `ư`.
 */
export function classifyCommentIntent(
  input: CanonicalCommentInput & { isEdited?: boolean },
  options: {
    postContext?: PostContext;
    shopAliases?: ShopAliasEntry[];
    existingAuthorKeys?: Set<string>;
  } = {}
): ClassifiedCommentResult {
  const rawText = input.text.trim();
  const normalizedText = normalizeVietnameseSocialText(rawText, options.shopAliases);
  const folded = foldVietnamese(normalizedText);
  const editHash = input.editHash || stableTextHash(folded);
  const id =
    input.id?.trim() ||
    `cm-${stableTextHash(`${normalizeCustomerKey(input.author)}|${folded}`)}`;

  // 0. Nếu là bình luận của chính chủ quán -> kiểm tra tín hiệu Hết món (INVENTORY_SIGNAL), còn lại là NOISE
  if (input.isPostAuthor) {
    const soldMatch = normalizedText.match(SOLD_OUT_RE);
    const soldItem = (soldMatch?.[2] || soldMatch?.[3] || soldMatch?.[4] || "").trim();
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "NOISE",
      intentConfidence: 0.98,
      editHash,
      isPostAuthor: true,
      soldOutItem: soldItem.length >= 2 ? soldItem : undefined,
    };
  }

  // 1. Chỉnh sửa bình luận (mutation detection từ Lớp 1) -> ORDER_AMEND
  if (input.isEdited) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "ORDER_AMEND",
      intentConfidence: 0.95,
      editHash,
      isEdited: true,
      amendHint: extractAmendHint(normalizedText),
    };
  }

  // 2. Nhiễu thuần túy (chấm, hóng, khen, tag bạn không có số lượng/món)
  const strippedMentionsFolded = foldVietnamese(
    normalizedText.replace(/@[\p{L}\p{N}_.-]+/gu, "").trim()
  );
  if (
    strippedMentionsFolded.length < 2 ||
    NOISE_INTENT_FOLDED_RE.test(strippedMentionsFolded) ||
    (!ORDER_SIGNAL_FOLDED_RE.test(folded) && COMPLIMENT_CHATTER_FOLDED_RE.test(strippedMentionsFolded)) ||
    (!ORDER_SIGNAL_FOLDED_RE.test(folded) &&
      /^@/.test(rawText) &&
      strippedMentionsFolded.length < 18 &&
      !/\d/.test(strippedMentionsFolded))
  ) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "NOISE",
      intentConfidence: 0.96,
      editHash,
    };
  }

  // 3. Hủy đơn (ORDER_CANCEL)
  if (CANCEL_INTENT_FOLDED_RE.test(folded)) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "ORDER_CANCEL",
      intentConfidence: 0.93,
      editHash,
    };
  }

  // 4. Sửa / đổi / thêm món vào đơn cũ (ORDER_AMEND)
  const authorKey = normalizeCustomerKey(input.author);
  const authorHasOrder = Boolean(options.existingAuthorKeys?.has(authorKey));
  if (
    AMEND_INTENT_FOLDED_RE.test(folded) &&
    (authorHasOrder || Boolean(input.parentCommentId) || /\b(doi|sua)\b/i.test(folded))
  ) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "ORDER_AMEND",
      intentConfidence: 0.9,
      editHash,
      amendHint: extractAmendHint(normalizedText),
    };
  }

  // 5. Đặt theo trí nhớ ("như cũ", "y như hôm qua") -> ORDER_REPEAT
  if (REPEAT_INTENT_FOLDED_RE.test(folded)) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "ORDER_REPEAT",
      intentConfidence: 0.91,
      editHash,
    };
  }

  // 6. Báo đã chuyển khoản (PAYMENT_CLAIM) — nếu không đồng thời là câu đặt món mới
  if (PAYMENT_CLAIM_FOLDED_RE.test(folded) && !ORDER_SIGNAL_FOLDED_RE.test(folded)) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "PAYMENT_CLAIM",
      intentConfidence: 0.92,
      editHash,
    };
  }

  // 7. Hỏi đáp cần trả lời (INQUIRY) — không có tín hiệu đặt số lượng món cụ thể
  const looksQuestion =
    (INQUIRY_INTENT_FOLDED_RE.test(folded) || normalizedText.endsWith("?")) &&
    !ORDER_SIGNAL_FOLDED_RE.test(folded);
  if (looksQuestion) {
    return {
      id,
      author: input.author,
      rawText,
      normalizedText,
      intent: "INQUIRY",
      intentConfidence: 0.9,
      editHash,
      suggestedReply: buildSuggestedInquiryReply(normalizedText, options.postContext),
    };
  }

  // 8. Mặc định: Bình luận đặt món mới (ORDER_NEW)
  const hasStrongOrderSignal = ORDER_SIGNAL_FOLDED_RE.test(folded);
  return {
    id,
    author: input.author,
    rawText,
    normalizedText,
    intent: "ORDER_NEW",
    intentConfidence: hasStrongOrderSignal ? 0.92 : 0.72,
    editHash,
  };
}

// ============================================================================
// TẦNG 4: CÔNG THỨC HIỆU CHUẨN ĐỘ TIN CẬY + CHỐNG NHẦM SỐ PHÒNG + EXPLAINABLE SPANS
// ============================================================================

/**
 * Kiểm tra & chặn lỗi kinh điển của LLM/Regex: nhầm số phòng ("P302", "1204") thành số lượng đặt món!
 */
export function sanitizeRoomNumberAsQty(items: OrderItem[], rawComment: string): {
  items: OrderItem[];
  guarded: boolean;
} {
  let guarded = false;
  const fixed = items.map((item) => {
    if (item.qty <= 20) return item;
    const qtyStr = String(item.qty);
    const looksRoomOrPhone =
      item.qty >= 100 ||
      new RegExp(`(?:p|phòng|phong|tầng|lầu|căn|nhà)\\s*\\.?\\s*${qtyStr}\\b`, "i").test(rawComment);
    if (looksRoomOrPhone) {
      guarded = true;
      return {
        ...item,
        qty: 1,
        confidence: Math.min(item.confidence, 0.65),
        note: [item.note, `Đã chặn nhầm số phòng (${qtyStr}) thành số lượng`].filter(Boolean).join(" · "),
      };
    }
    return item;
  });
  return { items: fixed, guarded };
}

/**
 * Rút trích các cụm từ bằng chứng (Explainable AI Spans) từ bình luận gốc
 * để OrderCard tô màu trực quan: 🟣 Món/SL · 🔵 Điểm giao · 🟠 Ghi chú.
 */
export function extractEvidenceSpans(order: Pick<Order, "rawComment" | "items" | "buildingOrTable">): EvidenceSpan[] {
  const comment = (order.rawComment ?? "").trim();
  if (!comment) return [];

  const spans: EvidenceSpan[] = [];
  const lower = comment.toLowerCase();
  const seen = new Set<string>();

  const pushSpan = (matchText: string, kind: EvidenceSpan["kind"]) => {
    const clean = matchText.trim();
    if (clean.length < 2) return;
    const key = `${kind}:${clean.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    spans.push({ text: clean, kind });
  };

  // 1. Món + số lượng (hỗ trợ cả tên đầy đủ lẫn tên rút gọn bỏ tiền tố "Cơm tấm / Bún / Trà...")
  for (const item of order.items) {
    const baseName = item.name.replace(/\s*\(\?\)\s*/g, "").trim();
    const words = baseName.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
    const ngramSet = new Set<string>([baseName.toLowerCase()]);
    for (let len = Math.min(4, words.length); len >= 2; len--) {
      for (let i = 0; i <= words.length - len; i++) {
        ngramSet.add(words.slice(i, i + len).join(" "));
      }
    }
    const candidates = Array.from(ngramSet)
      .filter((c) => c.length >= 3)
      .sort((a, b) => b.length - a.length);

    for (const cand of candidates) {
      const idx = lower.indexOf(cand);
      if (idx !== -1) {
        const prefix = comment.slice(Math.max(0, idx - 14), idx);
        const qtyPrefix = prefix.match(/(\d+(?:[.,]\d+)?\s*(?:p|phần|hộp|ly|cốc|cái|ổ|tô|bát|suất|mẹt|kg|ký|hũ|bịch|gói|chai)?\s*)$/i);
        const start = qtyPrefix ? idx - qtyPrefix[1].length : idx;
        pushSpan(comment.slice(start, idx + cand.length), "DISH");
        break;
      }
    }
  }

  // 2. Điểm giao / Tòa nhà
  const locPatterns = [
    /(?:sảnh|tòa|toa|block|tháp|thap|khu|hàng\s*rào|rào\s*cổng|rào|cổng\s*chính|cổng\s*sau|cổng\s*phụ|cổng\s*bảo\s*vệ|lễ\s*tân)\s+[A-Za-z0-9À-ỹ]{1,14}(?:\s+[A-Za-z0-9]{1,6})?/gi,
    /\b(?:[SABCET]\d{1,2}|BA\d)\b/g,
  ];
  for (const re of locPatterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(comment)) !== null) {
      pushSpan(m[0], "LOCATION");
    }
  }

  // 3. Ghi chú / Tùy biến
  const notePatterns = [
    /\b(?:không\s+hành|ko\s+hành|k\s+hành|ít\s+cơm|nhiều\s+cơm|ít\s+đá|không\s+đá|ít\s+đường|0%\s*đường|\d{2,3}%\s*đường|không\s+cay|ít\s+cay|không\s+tôm|ko\s+tôm|nhiều\s+sốt|thêm\s+trứng|size\s*[sml]|giao\s+gấp|như\s+cũ|như\s+hôm\s+qua)\b/gi,
  ];
  for (const re of notePatterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(comment)) !== null) {
      pushSpan(m[0], "NOTE");
    }
  }

  return spans.slice(0, 8);
}

/**
 * Công thức Hiệu chuẩn Độ tin cậy Tổng hợp (Tầng 4):
 *   C_final = clip[0,1](0.35 * C_llm + 0.30 * S_menu + 0.20 * S_math + 0.15 * S_loc - P_risk)
 */
export function calibrateOrderConfidence(
  order: Order,
  postContext?: PostContext,
  extraRisk = 0
): CalibratedConfidenceResult {
  const rawComment = order.rawComment ?? "";
  const lower = rawComment.toLowerCase();
  const reasons: string[] = [];

  // 1. Điểm gốc từ AI / parser
  const cLlm =
    order.items.length > 0
      ? Math.min(...order.items.map((i) => Number.isFinite(i.confidence) ? i.confidence : 0.75))
      : 0.5;

  // 2. S_menu: Kiểm chứng món với PostCatalogGraph (chống AI bịa món / sai giá)
  let sMenu = 0.85;
  const catalog = postContext?.menu ?? [];
  if (catalog.length > 0 && order.items.length > 0) {
    const scores = order.items.map((item) => {
      const cleanName = foldVietnamese(item.name.replace(/\(\?\)/g, ""));
      let best = 0;
      for (const entry of catalog) {
        const names = [entry.name, ...(entry.aliases ?? [])];
        for (const n of names) {
          const sim = computeFuzzySimilarity(cleanName, n);
          if (sim > best) best = sim;
        }
      }
      if (best >= 0.75) return 1.0;
      if (best >= 0.45) return 0.72;
      return 0.35;
    });
    sMenu = Math.min(...scores);
    if (sMenu < 0.7) {
      reasons.push("Món đặt chưa khớp rõ thực đơn bài đăng");
    }
  }

  // 3. S_math: Kiểm định số lượng, đơn giá & tổng tiền
  let sMath = 1.0;
  const hasZeroPrice = order.items.some((i) => i.unitPrice <= 0);
  const hasWeirdQty = order.items.some((i) => i.qty <= 0 || i.qty > 20);
  const expectedTotal = order.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const totalMismatch = Math.abs(expectedTotal - order.totalAmount) > 500;
  if (hasZeroPrice) {
    sMath = Math.min(sMath, 0.5);
    reasons.push("Có món chưa xác định đơn giá");
  }
  if (hasWeirdQty) {
    sMath = Math.min(sMath, 0.4);
    reasons.push("Số lượng bất thường cần kiểm tra lại");
  }
  if (totalMismatch) {
    sMath = Math.min(sMath, 0.6);
  }

  // 4. S_loc: Điểm giao rõ ràng hay dùng mặc định
  const sLoc =
    order.buildingOrTable &&
    order.buildingOrTable !== "Điểm giao chung" &&
    order.buildingOrTable !== "Chưa rõ điểm giao"
      ? 1.0
      : 0.65;
  if (sLoc < 1.0) {
    reasons.push("Chưa thấy rõ tòa/sảnh giao hàng");
  }

  // 5. P_risk: Phạt các tín hiệu mơ hồ ngôn ngữ / thiếu lựa chọn bắt buộc
  let penalty = extraRisk;
  if (REPEAT_INTENT_FOLDED_RE.test(foldVietnamese(lower))) {
    penalty += 0.22;
    reasons.push("Khách đặt theo trí nhớ ('như cũ')");
  }
  if (/\(\?\)/.test(order.items.map((i) => i.name).join(" "))) {
    penalty += 0.16;
    reasons.push("AI đánh dấu món cần chủ quán xác nhận");
  }
  if (/\?/.test(rawComment) && !/\[(?:PHONE|UNIT)_MASKED_\d+\]/.test(rawComment)) {
    penalty += 0.12;
    reasons.push("Bình luận có dấu hỏi/chưa chắc chắn");
  }
  if (postContext?.specialRules?.length) {
    for (const rule of postContext.specialRules) {
      if (/tôm/i.test(rule) && /đặc\s*biệt/i.test(lower) && !/tôm/i.test(lower)) {
        penalty += 0.18;
        reasons.push("Thiếu ghi chú có tôm / không tôm theo quy tắc quán");
      }
    }
  }

  const rawScore = 0.35 * cLlm + 0.3 * sMenu + 0.2 * sMath + 0.15 * sLoc - penalty;
  const calibrated = Number(Math.max(0, Math.min(1, rawScore)).toFixed(2));
  const tier: CalibratedConfidenceResult["tier"] =
    calibrated >= 0.85 ? "GREEN" : calibrated >= 0.55 ? "YELLOW" : "GRAY";

  return {
    calibrated,
    tier,
    breakdown: {
      llm: Number(cLlm.toFixed(2)),
      menu: Number(sMenu.toFixed(2)),
      math: Number(sMath.toFixed(2)),
      loc: Number(sLoc.toFixed(2)),
      penalty: Number(penalty.toFixed(2)),
    },
    reasons,
    evidenceSpans: extractEvidenceSpans(order),
  };
}

// ============================================================================
// BỘ SINH THẺ DUYỆT 1 CHẠM (TRIAGE ACTIONS) & HỘP HỎI ĐÁP (INQUIRIES)
// ============================================================================

export function buildTriageAndInquiries(params: {
  postId: string;
  postTitle?: string;
  classified: ClassifiedCommentResult[];
  existingOrders: Order[];
  postContext?: PostContext;
}): {
  triageActions: TriageAction[];
  inquiries: InquiryItem[];
} {
  const { postId, postTitle, classified, existingOrders, postContext } = params;
  const now = new Date().toISOString();
  const triageActions: TriageAction[] = [];
  const inquiries: InquiryItem[] = [];

  // Chỉ mục đơn gần nhất theo từng khách (Customer Memory + Active Batch State)
  const latestOrderByAuthor = new Map<string, Order>();
  const sortedOrders = [...existingOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const ord of sortedOrders) {
    const key = normalizeCustomerKey(ord.customerAlias);
    if (key && !latestOrderByAuthor.has(key)) {
      latestOrderByAuthor.set(key, ord);
    }
  }

  for (const item of classified) {
    const authKey = normalizeCustomerKey(item.author);
    const matchedOrder = authKey ? latestOrderByAuthor.get(authKey) : undefined;

    if (item.soldOutItem) {
      triageActions.push({
        id: `tr-sold-${item.id}`,
        postId,
        postTitle,
        kind: "SOLD_OUT",
        author: item.author,
        rawText: item.rawText,
        suggestedSummary: `Đánh dấu hết món "${item.soldOutItem}" trên bài bán này`,
        proposedPatch: { soldOutItem: item.soldOutItem },
        createdAt: now,
        status: "PENDING",
      });
      continue;
    }

    if (item.intent === "INQUIRY") {
      inquiries.push({
        id: `inq-${item.id}`,
        postId,
        author: item.author,
        rawText: item.rawText,
        suggestedReply:
          item.suggestedReply ||
          buildSuggestedInquiryReply(item.rawText, postContext),
        createdAt: now,
      });
      continue;
    }

    if (item.intent === "ORDER_CANCEL") {
      triageActions.push({
        id: `tr-cancel-${item.id}`,
        postId,
        postTitle,
        kind: "CANCEL",
        author: item.author,
        rawText: item.rawText,
        targetOrderId: matchedOrder?.id,
        targetOrderCode: matchedOrder?.orderCode,
        suggestedSummary: matchedOrder
          ? `Khách xin hủy đơn ${matchedOrder.orderCode} (${matchedOrder.items.map((i) => `${i.qty} ${i.name}`).join(", ")})`
          : `Khách ${item.author} nhắn hủy đơn — kiểm tra lại danh sách`,
        proposedPatch: { cancelOrder: true },
        createdAt: now,
        status: "PENDING",
      });
      continue;
    }

    if (item.intent === "ORDER_AMEND") {
      const firstItem = matchedOrder?.items[0];
      const setQty = item.amendHint?.setQty;
      const addQty = item.amendHint?.addQty;
      const addItemText = item.amendHint?.addItemText;
      let summary = matchedOrder
        ? `Khách đổi đơn ${matchedOrder.orderCode}: "${item.rawText}"`
        : `Khách sửa/thêm món: "${item.rawText}"`;

      let matchedAddPrice = 10000;
      if (addItemText && postContext?.menu?.length) {
        const found = postContext.menu.find(
          (m) => computeFuzzySimilarity(addItemText, m.name) >= 0.45
        );
        if (found && found.unitPrice > 0) matchedAddPrice = found.unitPrice;
      }

      if (matchedOrder && firstItem && setQty && setQty > 0) {
        summary = `Đổi đơn ${matchedOrder.orderCode}: ${firstItem.name} từ ${firstItem.qty} → ${setQty} ${firstItem.unit || "phần"}`;
      } else if (matchedOrder && addQty && addItemText) {
        summary = `Thêm vào đơn ${matchedOrder.orderCode}: +${addQty} ${addItemText}`;
      }

      triageActions.push({
        id: `tr-amend-${item.id}`,
        postId,
        postTitle,
        kind: "AMEND",
        author: item.author,
        rawText: item.rawText,
        targetOrderId: matchedOrder?.id,
        targetOrderCode: matchedOrder?.orderCode,
        suggestedSummary: summary,
        proposedPatch: {
          setQty,
          addQty,
          addItemName: addItemText,
          addItemPrice: addItemText ? matchedAddPrice : undefined,
        },
        createdAt: now,
        status: "PENDING",
      });
      continue;
    }

    if (item.intent === "ORDER_REPEAT" && matchedOrder) {
      triageActions.push({
        id: `tr-repeat-${item.id}`,
        postId,
        postTitle,
        kind: "REPEAT",
        author: item.author,
        rawText: item.rawText,
        targetOrderId: matchedOrder.id,
        targetOrderCode: matchedOrder.orderCode,
        suggestedSummary: `Đặt lặp lại như đơn cũ (${matchedOrder.items.map((i) => `${i.qty} ${i.name}`).join(", ")} · ${matchedOrder.buildingOrTable})`,
        proposedPatch: {
          repeatItems: matchedOrder.items.map((it) => ({ ...it, confidence: 1 })),
          repeatLocation: matchedOrder.buildingOrTable,
        },
        createdAt: now,
        status: "PENDING",
      });
      continue;
    }

    if (item.intent === "PAYMENT_CLAIM") {
      triageActions.push({
        id: `tr-pay-${item.id}`,
        postId,
        postTitle,
        kind: "PAYMENT_CLAIM",
        author: item.author,
        rawText: item.rawText,
        targetOrderId: matchedOrder?.id,
        targetOrderCode: matchedOrder?.orderCode,
        suggestedSummary: matchedOrder
          ? `Khách báo đã CK cho đơn ${matchedOrder.orderCode} — đối chiếu tiền về (không tin ảnh bill)`
          : `Khách ${item.author} báo đã CK — kiểm tra giao dịch chưa rõ đơn`,
        createdAt: now,
        status: "PENDING",
      });
    }
  }

  return { triageActions, inquiries };
}
