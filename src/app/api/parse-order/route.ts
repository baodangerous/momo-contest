import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { geminiGenerateJSON, getGeminiApiKey } from "@/lib/gemini";
import {
  buildZoneAliases,
  canonicalZone,
  extractDeliveryTime,
  generateOrderCode,
  normalizeCustomerKey,
  tidyDishName,
} from "@/lib/core-engine";
import {
  detectMerchantProfile,
  extractMenuFromPost,
  extractQtyAndUnit,
  MERCHANT_PROFILES,
  type MerchantMenuItem,
  type MerchantProfile,
} from "@/lib/merchant-agent";
import {
  buildContextAwareOrderPrompt,
  buildFallbackPostContext,
  buildPostContextPrompt,
  normalizePostContext,
  preprocessRawOrderInput,
  type PostContext,
} from "@/lib/post-context";
import {
  getGroqApiKey,
  groqParseJSON,
  groqParseOrders,
  groqTranscribe,
} from "@/lib/groq";
import { maskPIIBeforeAI } from "@/lib/privacy";
import {
  buildTriageAndInquiries,
  calibrateOrderConfidence,
  classifyCommentIntent,
  computeFuzzySimilarity,
  dedupeCanonicalComments,
  normalizeVietnameseSocialText,
  sanitizeRoomNumberAsQty,
  type CanonicalCommentInput,
} from "@/lib/comment-intelligence";
import {
  assignUniqueOrderCodes,
  filterDuplicateOrdersByHash,
  listOrders,
  upsertOrders,
} from "@/lib/server-store";
import { getSellerScope } from "@/lib/tenant";
import type {
  DeliveryTime,
  GateType,
  InquiryItem,
  MerchantProfileId,
  Order,
  OrderBatch,
  OrderBatchKind,
  OrderItem,
  ShopAliasEntry,
  SourceBox,
  TriageAction,
} from "@/types/khop";

// AI đọc bài đăng + bóc nhiều batch bình luận / ảnh / âm thanh có thể cần tới 60s
export const maxDuration = 60;

function extractDropOffPoint(text: string): string {
  const lower = text.toLowerCase();

  if (lower.includes("rào cổng sau") || lower.includes("cổng sau")) {
    const khu = text.match(/khu\s*([A-Za-z0-9]+)/i);
    return khu ? `Cổng sau Khu ${khu[1].toUpperCase()}` : "Cổng sau";
  }
  if (lower.includes("cổng chính")) {
    const khu = text.match(/khu\s*([A-Za-z0-9]+)/i);
    return khu ? `Cổng chính Khu ${khu[1].toUpperCase()}` : "Cổng chính";
  }
  const raoZone = text.match(/\b(?:hàng\s*)?rào\s+(?:cổng\s*)?([A-Za-z]\d{1,2}|\d+)\b/i);
  if (raoZone) {
    return `Rào ${raoZone[1].toUpperCase()}`;
  }
  if (lower.includes("hàng rào") || lower.includes("rào cổng")) {
    const khu = text.match(/khu\s*([A-Za-z0-9]+)/i);
    return khu ? `Hàng rào Khu ${khu[1].toUpperCase()}` : "Rào cổng";
  }
  if (lower.includes("cổng phụ")) return "Cổng phụ";
  if (lower.includes("cổng bảo vệ") || lower.includes("bảo vệ"))
    return "Cổng bảo vệ";
  if (lower.includes("lễ tân")) return "Lễ tân trệt";

  const troMatch = text.match(
    /(?:\d{1,4}\/\d{1,4}\s+)?(?:nhà\s*trọ|ktx|ký\s*túc\s*xá)\s+[^,\n.]{2,36}(?:,\s*(?:khu\s*phố|kp\.?)\s+[^,\n.]{2,24})?/i
  );
  if (troMatch) {
    return troMatch[0].replace(/\s+/g, " ").trim();
  }

  const namedTower = text.match(
    /\b(sảnh|tòa|toa|nhà|nha|block|tháp|thap|khu)\s+([A-Za-z]{1,2}\d{0,2})\b/i
  );
  if (namedTower) {
    const label =
      namedTower[1].charAt(0).toUpperCase() +
      namedTower[1].slice(1).toLowerCase();
    return `${label} ${namedTower[2].toUpperCase()}`;
  }

  const codeOnly = text.toUpperCase().match(/\b([SABCET]\d{1,2}|BA\d)\b/);
  if (codeOnly) {
    return codeOnly[1].startsWith("S")
      ? `Sảnh ${codeOnly[1]}`
      : `Tòa ${codeOnly[1]}`;
  }

  return "Điểm giao chung";
}

function extractModifiers(lower: string): string[] {
  const mods: string[] = [];
  if (lower.includes("không hành") || lower.includes("ko hành"))
    mods.push("Không hành");
  if (lower.includes("không tôm") || lower.includes("ko tôm") || lower.includes("hong tôm"))
    mods.push("Không tôm");
  if (lower.includes("nhiều sốt")) mods.push("Nhiều sốt");
  if (lower.includes("ít cơm")) mods.push("Ít cơm");
  if (lower.includes("ít mỡ")) mods.push("Ít mỡ");
  if (lower.includes("size l")) mods.push("Size L");
  if (lower.includes("ít đá")) mods.push("Ít đá");
  if (lower.includes("không đường") || lower.includes("ko đường"))
    mods.push("0% đường");
  const sugarPct = lower.match(/(\d{2,3})%\s*đường/);
  if (sugarPct) mods.push(`${sugarPct[1]}% đường`);
  if (lower.includes("chín cây")) mods.push("Chín cây");
  if (lower.includes("giao gấp")) mods.push("Giao gấp");
  return mods;
}

const NON_ORDER_COMMENT_RE =
  /^(còn\s+.{0,20}(không|ko|k)\??|giá\s+(sao|nhiêu|bao nhiêu)|ship\s+.{0,25}(bao nhiêu|nhiêu|không)|nhìn ngon quá|ngon quá|quán ngon|chúc mừng|chúc quán|ủng hộ|inbox|ib\b|rep ib|check ib|hết chưa|có bán|mở cửa|dạ\s+chị|trả lời|chia sẻ|thích|like|reply|share)/i;

const ORDER_SIGNAL_RE =
  /(?:\b\d+(?:[.,]\d+)?\s*(?:p|phần|hộp|ly|cốc|cái|ổ|tô|bát|suất|mẹt|kg|ký|hũ|bịch|gói|chai|trái|quả|thùng|lốc|chục|combo|set)?\s+[a-zà-ỹ]{2,})|\b(cho\s+em|cho\s+mình|cho\s+chị|cho\s+anh|lấy\s+\d|đặt\s+\d|ship\s+(?:cho|ra|qua|tới)|giao\s+(?:cho|ra|qua|tới|lúc|\d+h))/i;

function isLikelyNonOrderComment(restPart: string): boolean {
  const trimmed = restPart.trim();
  if (trimmed.length < 3) return true;
  if (NON_ORDER_COMMENT_RE.test(trimmed) && !ORDER_SIGNAL_RE.test(trimmed)) {
    return true;
  }
  if (
    trimmed.endsWith("?") &&
    !/\b\d+\s*(?:p|phần|hộp|ly|cái|ổ|tô|kg|ký|hũ|bịch)\b/i.test(trimmed) &&
    !/như cũ|như hôm qua|như đợt trước/i.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function extractFreeformDishName(restPart: string): string {
  const cleaned = restPart
    .replace(/\[(?:PHONE|UNIT)_MASKED_\d+\]/g, " ")
    .replace(/\b(?:giao|ship)\s+(?:lúc\s*)?\d{1,2}h\d{0,2}.*$/i, "")
    .replace(
      /\b(?:sảnh|tòa|toa|block|tháp|hàng rào|rào cổng|rào|cổng chính|cổng sau|cổng bảo vệ|lễ tân|nhà trọ|khu phố|kp\.?|ktx)\s+[a-z0-9à-ỹ\s/.-]{1,32}/gi,
      " "
    )
    .replace(/\b(?:cho\s+em|cho\s+mình|cho\s+chị|cho\s+anh|cho|lấy|đặt|gửi|order)\b/gi, " ")
    .replace(
      /\b\d+(?:[.,]\d+)?\s*(?:p|phần|hộp|ly|cốc|cái|ổ|tô|suất|mẹt|kg|ký|hũ|bịch|gói|chai|trái|quả)\b/gi,
      " "
    )
    .replace(/\b(?:ạ|nha|nhé|nhe|nha chị|nha shop|nha quán|giúp em|dùm em)\b/gi, " ")
    .replace(/[.,;]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  const candidate = cleaned.split(",")[0].trim().slice(0, 48);
  return candidate.length >= 3 ? tidyDishName(candidate) : "";
}

function postContextToMenuItems(ctx?: PostContext): MerchantMenuItem[] {
  if (!ctx) return [];
  const exactMenuNames = new Set(ctx.menu.map((m) => m.name.toLowerCase().trim()));
  return ctx.menu.map((m) => {
    const lowerName = m.name.toLowerCase().trim();
    const words = lowerName.split(/\s+/).filter(Boolean);
    const shortPrefixes: string[] = [];
    if (words.length >= 3) shortPrefixes.push(words.slice(0, 3).join(" "));
    if (words.length >= 2) shortPrefixes.push(words.slice(0, 2).join(" "));
    // Tránh gán tiền tố rút gọn nếu nó trùng đúng tên của 1 món khác (VD: "Sườn bì chả" KHÔNG được cướp từ khóa "sườn bì" của món "Sườn bì"!)
    const safePrefixes = shortPrefixes.filter(
      (p) => p === lowerName || !exactMenuNames.has(p)
    );
    const safeAliases = m.aliases
      .map((a) => a.toLowerCase().trim())
      .filter((a) => a === lowerName || !exactMenuNames.has(a));
    const keywords = Array.from(
      new Set([lowerName, ...safeAliases, ...safePrefixes])
    )
      .filter((k) => k.length >= 4)
      .sort((a, b) => b.length - a.length);
    return {
      name: m.name,
      keywords,
      unitPrice: m.unitPrice,
      defaultUnit: m.defaultUnit || "phần",
    };
  });
}

/**
 * Adaptive Hybrid Parser (dự phòng khi AI bận / quá dài).
 * Ưu tiên thực đơn đã rút trích từ PostContext / bài đăng thật, lọc bình luận hỏi đáp/khen ngợi
 * và KHÔNG tự đổi món lạ thành "Sườn bì chả".
 */
function fallbackParseOrders(
  gateType: GateType,
  comments: string[],
  profile: MerchantProfile,
  sellerId: string,
  postContent?: string,
  postContext?: PostContext
): Order[] {
  const now = new Date().toISOString();
  const contextMenu = postContextToMenuItems(postContext);
  const dynamicMenu: MerchantMenuItem[] =
    contextMenu.length > 0 ? contextMenu : extractMenuFromPost(postContent);
  const combinedMenu: MerchantMenuItem[] = [...dynamicMenu, ...profile.menu];

  const seqByZone = new Map<string, number>();
  const results: Order[] = [];

  comments.forEach((line, index) => {
    const [aliasPart, restPart] = line.includes(":")
      ? [line.split(":")[0].trim(), line.split(":").slice(1).join(":").trim()]
      : [`Khách ${index + 1}`, line];

    if (isLikelyNonOrderComment(restPart)) return;

    const lower = restPart.toLowerCase();
    const dropOff = extractDropOffPoint(restPart);
    const nextSeq = (seqByZone.get(dropOff) ?? 0) + 1;
    seqByZone.set(dropOff, nextSeq);
    const orderCode = generateOrderCode("CONDO", dropOff, nextSeq);

    const isUncertain =
      lower.includes("như cũ") ||
      lower.includes("như hôm qua") ||
      lower.includes("như đợt trước") ||
      lower.includes("không rõ") ||
      lower.includes("giống hôm qua") ||
      lower.includes("gì ngon") ||
      lower.includes("?");

    const mods = extractModifiers(lower);
    const isSizeL = lower.includes("size l");
    const items: OrderItem[] = [];
    const matchedNames = new Set<string>();
    const matchedSpans: Array<[number, number]> = [];
    const overlapsMatched = (start: number, end: number) =>
      matchedSpans.some(([s, e]) => start < e && end > s);

    for (const menuItem of combinedMenu) {
      for (const kw of menuItem.keywords) {
        const idx = lower.indexOf(kw);
        const end = idx + kw.length;
        if (
          idx !== -1 &&
          !overlapsMatched(idx, end) &&
          !matchedNames.has(menuItem.name.toLowerCase())
        ) {
          if (menuItem.name === "Sườn bì" && matchedNames.has("sườn bì chả")) {
            break;
          }
          matchedNames.add(menuItem.name.toLowerCase());
          matchedSpans.push([idx, end]);
          const windowStart = Math.max(0, idx - 22);
          const windowEnd = Math.min(lower.length, idx + kw.length + 14);
          const snippet = lower.slice(windowStart, windowEnd);
          const { qty, unit, multiplierNote } = extractQtyAndUnit(
            snippet,
            menuItem.defaultUnit
          );
          const itemNotes = [
            ...(items.length === 0 ? mods : []),
            multiplierNote || "",
            menuItem.unitPrice === 0 ? "Bài đăng chưa ghi giá" : "",
            isUncertain && items.length === 0 ? "AI chưa chắc chắn" : "",
          ].filter(Boolean);

          const unitPrice =
            profile.id === "DRINK_CAFE" && isSizeL && unit === "ly"
              ? menuItem.unitPrice + 5000
              : menuItem.unitPrice;

          items.push({
            id: `it-${index}-${items.length + 1}`,
            name:
              isUncertain && items.length === 0
                ? `${menuItem.name} (?)`
                : menuItem.name,
            qty,
            unit,
            unitPrice,
            note: itemNotes.join(", ") || undefined,
            confidence:
              menuItem.unitPrice === 0
                ? 0.65
                : isUncertain
                  ? 0.62
                  : lower.includes("thêm bì")
                    ? 0.74
                    : 0.94,
          });
          break;
        }
      }
    }

    if (items.length === 0) {
      if (!ORDER_SIGNAL_RE.test(restPart) && !isUncertain) return;
      const freeformName = extractFreeformDishName(restPart);
      if (!freeformName && !isUncertain) return;
      const defaultPrice = dynamicMenu[0]?.unitPrice ?? 0;
      const defaultUnit = dynamicMenu[0]?.defaultUnit ?? profile.defaultUnit;
      const { qty, unit } = extractQtyAndUnit(lower, defaultUnit);
      items.push({
        id: `it-${index}-1`,
        name: freeformName ? `${freeformName} (?)` : `${profile.menu[0].name} (?)`,
        qty,
        unit,
        unitPrice: defaultPrice,
        note: [
          ...mods,
          defaultPrice === 0 ? "Chưa rõ giá — kiểm tra lại" : "AI chưa chắc món",
        ]
          .filter(Boolean)
          .join(", "),
        confidence: 0.6,
      });
    }

    const totalAmount = Math.round(
      items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0)
    );
    const confidenceMin = Math.min(...items.map((i) => i.confidence));

    results.push({
      id: `ord-${Date.now()}-${index}`,
      sellerId,
      gateType,
      orderCode,
      customerAlias: aliasPart,
      buildingOrTable: dropOff,
      items,
      totalAmount,
      paidAmount: 0,
      status: "PENDING",
      confidenceMin,
      rawComment: line,
      deliveryTime: extractDeliveryTime(restPart),
      createdAt: now,
      updatedAt: now,
    });
  });

  return results;
}

function parseSourceBox(value: unknown): SourceBox | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const nums = value.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) return undefined;
  const [ymin, xmin, ymax, xmax] = nums.map((n) => Math.min(1000, Math.max(0, n)));
  if (ymax <= ymin || xmax <= xmin) return undefined;
  return [ymin, xmin, ymax, xmax];
}

function parseAiDeliveryTime(
  rawTime: unknown,
  rawComment?: string
): DeliveryTime | undefined {
  if (typeof rawTime === "string") {
    const m = rawTime.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (m) {
      const h = Number(m[1]);
      const min = Number(m[2]);
      if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
        return {
          time: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
          source: "COMMENT",
        };
      }
    }
  }
  return extractDeliveryTime(rawComment);
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\[\]_]+/g, " ")
    .trim();
}

function findUncoveredComments(comments: string[], orders: Order[]): string[] {
  if (comments.length <= 1 || orders.length === 0) return [];
  const lineTokens = comments.map((l) => new Set(normalizeForMatch(l).split(" ")));
  const used = new Set<number>();
  for (const o of orders) {
    const rawTokens = normalizeForMatch(o.rawComment ?? "")
      .split(" ")
      .filter(Boolean);
    if (rawTokens.length === 0) continue;
    let best = -1;
    let bestScore = 0;
    lineTokens.forEach((tokens, i) => {
      if (used.has(i)) return;
      const score = rawTokens.filter((t) => tokens.has(t)).length / rawTokens.length;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0 && bestScore >= 0.55) used.add(best);
  }
  if (used.size === 0) return [];
  return comments.filter((_, i) => !used.has(i));
}

/** Chia danh sách bình luận thành từng đợt 20 bình luận để AI xử lý chính xác kể cả khi bài có 50-100 bình luận */
const AI_CHUNK_SIZE = 20;
const AI_MAX_COMMENTS = Number(process.env.AI_MAX_COMMENTS ?? 120);
const CACHE_SIZE = 60;

const POST_CONTEXT_CACHE = new Map<string, PostContext>();
const AI_RESULT_CACHE = new Map<
  string,
  {
    orders: Order[];
    engine: "groq" | "gemini" | "fallback";
    postContext?: PostContext;
  }
>();

const PRIVATE_FLOOR = /[,\s-]*\b(?:tầng|tang|lầu|lau)\s*\d{1,2}\b/gi;
const AMBIGUOUS_PHRASES =
  /như cũ|nhu cu|không rõ|khong ro|giống hôm qua|như hôm qua|tùy shop|tuỳ shop/;

function mapAiOrders(
  rawArr: unknown[],
  activeProfile: MerchantProfile,
  gateType: GateType,
  sellerId: string,
  idPrefix: string,
  keepSourceBox: boolean
): Order[] {
  const now = new Date().toISOString();
  let seq = 1;
  return rawArr
    .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === "object")
    .map((o, idx) => {
      const rawItems = Array.isArray(o.items) ? (o.items as Partial<OrderItem>[]) : [];
      const items: OrderItem[] = rawItems.map((item, iIdx) => {
        const parsedPrice = Number(item.unitPrice);
        const hasValidPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
        const baseConf =
          typeof item.confidence === "number" ? item.confidence : 0.92;
        return {
          id: `${idPrefix}-${Date.now()}-${idx}-${iIdx}`,
          name: tidyDishName(String(item.name ?? "Món")),
          qty: Math.max(0.1, Number(item.qty ?? 1) || 1),
          unit: item.unit ? String(item.unit) : activeProfile.defaultUnit,
          unitPrice: hasValidPrice ? Math.round(parsedPrice) : 0,
          note: item.note
            ? String(item.note)
            : !hasValidPrice
              ? "Bài đăng chưa ghi giá — kiểm tra lại"
              : undefined,
          confidence: hasValidPrice ? baseConf : Math.min(baseConf, 0.65),
        };
      });

      const rawStr = String(o.rawComment ?? "");
      if (AMBIGUOUS_PHRASES.test(rawStr.toLowerCase())) {
        for (const it of items) it.confidence = Math.min(it.confidence, 0.7);
      }
      const totalAmount = Math.round(
        items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
      );

      const buildingOrTable =
        String(o.buildingOrTable || "Điểm giao chung")
          .replace(PRIVATE_FLOOR, "")
          .replace(/\s{2,}/g, " ")
          .trim() || "Điểm giao chung";
      const rawComment = rawStr ? maskPIIBeforeAI(rawStr).maskedText : undefined;

      return {
        id: `ord-${idPrefix}-${Date.now()}-${idx}`,
        sellerId,
        gateType,
        orderCode: generateOrderCode(gateType, buildingOrTable, seq++),
        customerAlias: String(o.customerAlias || `Khách ${idx + 1}`),
        buildingOrTable,
        items,
        totalAmount,
        paidAmount: 0,
        status: "PENDING",
        confidenceMin:
          items.length > 0 ? Math.min(...items.map((i) => i.confidence)) : 0.9,
        rawComment,
        deliveryTime: parseAiDeliveryTime(o.deliveryTime, rawStr),
        sourceBox: keepSourceBox ? parseSourceBox(o.sourceBox) : undefined,
        createdAt: now,
        updatedAt: now,
      } satisfies Order;
    })
    .filter((o) => o.items.length > 0);
}

/**
 * Stage 1: AI đọc và hiểu sâu ngữ cảnh + thực đơn + quy tắc bán hàng của bài đăng (hỗ trợ Multimodal Text + Ảnh Menu, có LRU cache).
 */
async function resolvePostContext(
  postContent: string,
  groqKey: string | null,
  geminiKey?: string,
  menuImages?: Array<{ base64: string; mimeType: string }>,
  confirmedMenu?: Array<{ name: string; unitPrice: number; defaultUnit?: string; aliases?: string[] }>
): Promise<PostContext> {
  if (Array.isArray(confirmedMenu) && confirmedMenu.length > 0) {
    const base = buildFallbackPostContext(postContent || "Bài đăng bán hàng");
    return {
      ...base,
      menu: confirmedMenu.map((m) => ({
        name: tidyDishName(m.name),
        aliases: Array.isArray(m.aliases) ? m.aliases : [],
        unitPrice: Math.max(0, Math.round(Number(m.unitPrice) || 0)),
        defaultUnit: m.defaultUnit || "phần",
      })),
    };
  }

  const imageSig = (menuImages ?? [])
    .slice(0, 3)
    .map((img) => `${img.base64.length}:${img.base64.slice(0, 128)}`)
    .join("|");
  const ctxKey = createHash("sha256").update(`${postContent}|${imageSig}`).digest("hex");
  const cachedCtx = POST_CONTEXT_CACHE.get(ctxKey);
  if (cachedCtx) return cachedCtx;

  const hasMenuImages = Array.isArray(menuImages) && menuImages.length > 0;

  // Fast-path: nếu không có ảnh menu & bài đăng ngắn gọn đã trích được >= 2 món có giá rõ ràng
  const quickCtx = buildFallbackPostContext(postContent);
  const pricedCount = quickCtx.menu.filter((m) => m.unitPrice > 0).length;
  const hasComplexPricing = /đồng\s*giá|dong\s*gia|tùy\s*topping|tuỳ\s*topping|mix\s*\d|combo|giảm\s*\d|tặng/i.test(
    postContent
  );
  if (!hasMenuImages && pricedCount >= 2 && !hasComplexPricing && postContent.length <= 1200) {
    if (POST_CONTEXT_CACHE.size >= CACHE_SIZE) {
      const oldest = POST_CONTEXT_CACHE.keys().next().value;
      if (oldest) POST_CONTEXT_CACHE.delete(oldest);
    }
    POST_CONTEXT_CACHE.set(ctxKey, quickCtx);
    return quickCtx;
  }

  const prompt = buildPostContextPrompt(
    hasMenuImages
      ? `${postContent}\n\n[KÈM ẢNH THỰC ĐƠN: hãy đọc cả tên món và đơn giá ghi trên ảnh thực đơn đính kèm!]`
      : postContent
  );
  let extracted: PostContext | null = null;

  if (geminiKey && !geminiKey.includes("your_gemini")) {
    try {
      const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
      if (hasMenuImages) {
        for (const img of menuImages.slice(0, 2)) {
          if (img.base64 && img.mimeType) {
            parts.push({ inlineData: { data: img.base64, mimeType: img.mimeType } });
          }
        }
      }
      const { data: raw } = await geminiGenerateJSON(geminiKey, parts);
      extracted = normalizePostContext(raw, postContent);
    } catch (err) {
      console.warn("Stage 1 Gemini post-context failed:", err);
    }
  }

  if (!extracted && groqKey) {
    try {
      const raw = await groqParseJSON(groqKey, prompt);
      extracted = normalizePostContext(raw, postContent);
    } catch (err) {
      console.warn("Stage 1 Groq post-context failed:", err);
    }
  }

  const finalCtx = extracted ?? buildFallbackPostContext(postContent);
  if (POST_CONTEXT_CACHE.size >= CACHE_SIZE) {
    const oldest = POST_CONTEXT_CACHE.keys().next().value;
    if (oldest) POST_CONTEXT_CACHE.delete(oldest);
  }
  POST_CONTEXT_CACHE.set(ctxKey, finalCtx);
  return finalCtx;
}

function parseLineToCanonical(line: string, index: number): CanonicalCommentInput {
  const trimmed = line.trim();
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 1 && colonIdx <= 40) {
    const maybeAuthor = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 1).trim();
    if (rest.length >= 1 && !/^(https?|sdt|sđt|địa chỉ|ship|giao|lưu ý)$/i.test(maybeAuthor)) {
      return { author: maybeAuthor, text: rest };
    }
  }
  return { author: `Khách ${index + 1}`, text: trimmed };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sellerId, isLive } = getSellerScope(request, body.mode);
    const gateType: GateType = "CONDO";
    const profilePreference: MerchantProfileId = body.merchantProfile || "AUTO";
    const rawMaskedText: string = String(body.maskedText ?? "").trim();
    const explicitPostContent: string | undefined =
      typeof body.postContent === "string" && body.postContent.trim()
        ? body.postContent.trim()
        : undefined;
    const imageBase64: string | undefined = body.imageBase64;
    const imageMimeType: string | undefined = body.imageMimeType;
    const extraImages: Array<{ base64: string; mimeType: string }> = Array.isArray(body.images)
      ? (body.images as Array<{ base64?: string; mimeType?: string }>)
          .filter((img): img is { base64: string; mimeType: string } =>
            Boolean(img?.base64 && img?.mimeType)
          )
          .slice(0, 4)
      : [];
    const allImages: Array<{ base64: string; mimeType: string }> = [
      ...(imageBase64 && imageMimeType ? [{ base64: imageBase64, mimeType: imageMimeType }] : []),
      ...extraImages,
    ].slice(0, 4);
    const menuImages: Array<{ base64: string; mimeType: string }> = Array.isArray(body.menuImages)
      ? (body.menuImages as Array<{ base64?: string; mimeType?: string }>)
          .filter((img): img is { base64: string; mimeType: string } =>
            Boolean(img?.base64 && img?.mimeType)
          )
          .slice(0, 2)
      : [];
    const confirmedMenu = Array.isArray(body.confirmedMenu) ? body.confirmedMenu : undefined;
    const shopAliases: ShopAliasEntry[] = Array.isArray(body.shopAliases)
      ? (body.shopAliases as ShopAliasEntry[]).slice(0, 100)
      : [];
    const clientExistingOrders: Order[] = Array.isArray(body.existingOrders)
      ? (body.existingOrders as Order[]).slice(0, 150)
      : [];
    const commentsMeta: CanonicalCommentInput[] = Array.isArray(body.commentsMeta)
      ? (body.commentsMeta as CanonicalCommentInput[]).filter((c) => c?.text?.trim())
      : [];
    const audioBase64: string | undefined = body.audioBase64;
    const audioMimeType: string | undefined = body.audioMimeType;

    if (!rawMaskedText && allImages.length === 0 && !audioBase64 && commentsMeta.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung comment, âm thanh, file hoặc tải ảnh." },
        { status: 400 }
      );
    }

    const primaryImage = allImages[0];

    const groqKey = getGroqApiKey();
    const geminiKey = getGeminiApiKey();
    const hasGeminiKey = Boolean(geminiKey);

    // Nếu có ghi âm -> chuyển thành chữ trước bằng Groq Whisper (nếu có key hợp lệ), che PII rồi gộp vào luồng chuẩn hóa
    let textInput = rawMaskedText;
    let groqTranscribed = false;
    if (audioBase64 && audioMimeType && groqKey) {
      try {
        const transcript = await groqTranscribe(
          groqKey,
          audioBase64,
          audioMimeType,
          "Đặt món, điểm nhận: Sảnh S1, Sảnh S2, Rào A2, Hàng rào Khu A, Tòa BA4, Cổng bảo vệ."
        );
        const maskedTranscript = maskPIIBeforeAI(transcript).maskedText;
        textInput = [textInput, maskedTranscript].filter(Boolean).join("\n");
        groqTranscribed = true;
      } catch (err) {
        console.warn("Groq Whisper transcription failed:", err);
      }
    }

    // Stage 0: Tiền xử lý đầu vào Facebook/Zalo (tự tách bài đăng vs bình luận nếu copy chung,
    // gom bình luận nhiều dòng thành 1 dòng/khách và bỏ nút "Trả lời / Chia sẻ / Thích")
    const preprocessed = preprocessRawOrderInput(textInput, explicitPostContent);
    const effectivePostContent = preprocessed.postContent;
    const rawCanonicalComments: CanonicalCommentInput[] =
      commentsMeta.length > 0
        ? commentsMeta
        : preprocessed.comments.map((line, i) => parseLineToCanonical(line, i));

    // Lấy danh sách đơn hiện có của quán để nhận diện ngữ cảnh hội thoại (Sửa/Hủy/Đặt như cũ)
    const serverExisting = await listOrders(gateType, sellerId).catch(() => [] as Order[]);
    const combinedExistingMap = new Map<string, Order>();
    for (const o of [...serverExisting, ...clientExistingOrders]) {
      combinedExistingMap.set(o.id, o);
    }
    const existingOrders = Array.from(combinedExistingMap.values());
    const existingAuthorKeys = new Set(
      existingOrders.map((o) => normalizeCustomerKey(o.customerAlias)).filter(Boolean)
    );

    // Stage 0.5: Khử trùng lặp 2 lớp (Exact ID + editHash + Fuzzy Overlap cho ảnh chụp cuộn)
    const deduped = dedupeCanonicalComments(rawCanonicalComments);

    const agentMeta = detectMerchantProfile(
      [effectivePostContent, ...deduped.unique.map((c) => c.text)].join("\n"),
      profilePreference
    );
    const activeProfile = MERCHANT_PROFILES[agentMeta.profileId];

    // Stage 1: Hiểu ngữ cảnh & rút thực đơn chuẩn (hỗ trợ Multimodal Text + Ảnh Menu + Confirmed Menu 3 giây)
    let postContext: PostContext | undefined;
    const skipAiBase =
      deduped.unique.length > AI_MAX_COMMENTS && allImages.length === 0 && !audioBase64;

    if (effectivePostContent || menuImages.length > 0 || confirmedMenu?.length) {
      postContext = await resolvePostContext(
        effectivePostContent || "Bài đăng bán hàng",
        !skipAiBase ? groqKey : null,
        !skipAiBase ? (geminiKey ?? undefined) : undefined,
        menuImages,
        confirmedMenu
      );
    }

    // Stage 2 (Fast Local Intent Gate < 5ms, $0): Phân loại 7 Intent trước khi gọi LLM!
    const classified = deduped.unique.map((ev) =>
      classifyCommentIntent(ev, {
        postContext,
        shopAliases,
        existingAuthorKeys,
      })
    );

    const postScopeForTriage = String(body.postId ?? body.batch?.id ?? "direct");
    const { triageActions, inquiries } = buildTriageAndInquiries({
      postId: postScopeForTriage,
      postTitle: String(body.batch?.label ?? postContext?.shopSummary ?? ""),
      classified,
      existingOrders,
      postContext,
    });

    // Chỉ chuyển các bình luận ORDER_NEW (hoặc ORDER_REPEAT chưa tìm thấy lịch sử khách) lên AI bóc đơn!
    const matchedRepeatIds = new Set(
      triageActions.filter((t) => t.kind === "REPEAT").map((t) => t.id.replace(/^tr-repeat-/, ""))
    );
    const routedForOrder = classified.filter(
      (c) =>
        c.intent === "ORDER_NEW" ||
        (c.intent === "ORDER_REPEAT" && !matchedRepeatIds.has(c.id))
    );
    const normalizedComments = routedForOrder.map((c) =>
      c.author && !c.author.startsWith("Khách ")
        ? `${c.author}: ${c.normalizedText}`
        : c.normalizedText
    );

    const intentStats = {
      total: rawCanonicalComments.length,
      fuzzyDeduped: deduped.duplicatesRemoved,
      editedDetected: deduped.editedDetected,
      ordersRouted: routedForOrder.length,
      filteredNoise: classified.filter((c) => c.intent === "NOISE").length,
      inquiries: inquiries.length,
      triageCount: triageActions.length,
    };

    const cacheKey = createHash("sha256")
      .update(
        [
          agentMeta.profileId,
          effectivePostContent.slice(0, 1500),
          normalizedComments.join("\n"),
          JSON.stringify(confirmedMenu ?? []),
          allImages.map((img) => `${img.base64.length}:${img.base64.slice(0, 512)}`).join("|"),
          audioBase64?.length ?? 0,
          audioBase64?.slice(0, 2000) ?? "",
        ].join("|")
      )
      .digest("hex");

    const skipAi =
      normalizedComments.length > AI_MAX_COMMENTS && allImages.length === 0 && !audioBase64;
    const hasAnythingForAi =
      normalizedComments.length > 0 || allImages.length > 0 || Boolean(audioBase64);
    const cached = hasAnythingForAi ? AI_RESULT_CACHE.get(cacheKey) : undefined;

    let parsedOrders: Order[] | null = hasAnythingForAi ? null : [];
    let aiSucceeded = !hasAnythingForAi;
    let engineUsed: "groq" | "gemini" | "fallback" = "fallback";
    let aiError: string | undefined;

    if (cached) {
      parsedOrders = cached.orders.map((o, i) => ({
        ...o,
        id: `ord-${Date.now()}-${i}`,
        sellerId,
        items: o.items.map((it) => ({ ...it })),
      }));
      engineUsed = cached.engine;
      aiSucceeded = cached.engine !== "fallback";
      if (!postContext && cached.postContext) postContext = cached.postContext;
    }

    // Stage 3: Gọi AI theo từng micro-batch 20 bình luận (hoặc Multi-Screenshot Stitcher lên tới 4 ảnh cuộn)
    if (!aiSucceeded && !skipAi && hasAnythingForAi && (groqKey || hasGeminiKey)) {
      const chunks: string[][] =
        normalizedComments.length > 0
          ? Array.from(
              { length: Math.ceil(normalizedComments.length / AI_CHUNK_SIZE) },
              (_, i) =>
                normalizedComments.slice(i * AI_CHUNK_SIZE, (i + 1) * AI_CHUNK_SIZE)
            )
          : [[]];

      // Ưu tiên Gemini (hỗ trợ đa phương thức văn bản + NHIỀU ảnh chụp cuộn + ghi âm, tự chuyển model khi cao tải)
      if (hasGeminiKey && geminiKey) {
        try {
          const allGeminiOrders: Order[] = [];
          const PARALLEL_BATCH = 3;
          for (let start = 0; start < chunks.length; start += PARALLEL_BATCH) {
            const slice = chunks.slice(start, start + PARALLEL_BATCH);
            const batchResults = await Promise.all(
              slice.map(async (chunk, offset) => {
                const cIdx = start + offset;
                const multiHint =
                  allImages.length > 1 && cIdx === 0
                    ? `\nLƯU Ý MULTI-SCREENSHOT: Có ${allImages.length} ảnh chụp màn hình cuộn liên tiếp. Nếu cùng 1 bình luận xuất hiện ở mép của 2 ảnh thì CHỈ tạo 1 đơn duy nhất, KHÔNG nhân đôi.`
                    : "";
                const prompt =
                  buildContextAwareOrderPrompt({
                    postContext,
                    postContent: effectivePostContent,
                    comments: chunk,
                    hasImage: Boolean(allImages.length > 0 && cIdx === 0),
                    fallbackProfileHint: activeProfile.name,
                  }) + multiHint;
                const parts: Array<
                  string | { inlineData: { data: string; mimeType: string } }
                > = [prompt];
                if (allImages.length > 0 && cIdx === 0) {
                  for (const img of allImages) {
                    parts.push({ inlineData: { data: img.base64, mimeType: img.mimeType } });
                  }
                }
                if (audioBase64 && audioMimeType && cIdx === 0 && !groqTranscribed) {
                  parts.push({ inlineData: { data: audioBase64, mimeType: audioMimeType } });
                }
                const { data: rawJson } = await geminiGenerateJSON(geminiKey, parts);
                const rawArr = Array.isArray(rawJson)
                  ? rawJson
                  : rawJson && typeof rawJson === "object" && Array.isArray((rawJson as { orders?: unknown[] }).orders)
                    ? (rawJson as { orders: unknown[] }).orders
                    : [];
                return mapAiOrders(
                  rawArr,
                  activeProfile,
                  gateType,
                  sellerId,
                  `gm${cIdx}`,
                  allImages.length <= 1
                );
              })
            );
            for (const orders of batchResults) allGeminiOrders.push(...orders);
          }
          parsedOrders = allGeminiOrders;
          aiSucceeded = true;
          engineUsed = "gemini";
          aiError = undefined;
        } catch (aiErr) {
          aiError = aiErr instanceof Error ? aiErr.message : String(aiErr);
          console.warn("Stage 2 Gemini failed:", aiErr);
        }
      }

      // Dự phòng sang Groq nếu Gemini lỗi hoặc không có key
      if (!aiSucceeded && groqKey) {
        try {
          const allGroqOrders: Order[] = [];
          const PARALLEL_BATCH = 2;
          for (let start = 0; start < chunks.length; start += PARALLEL_BATCH) {
            const slice = chunks.slice(start, start + PARALLEL_BATCH);
            const batchResults = await Promise.all(
              slice.map(async (chunk, offset) => {
                const cIdx = start + offset;
                const prompt = buildContextAwareOrderPrompt({
                  postContext,
                  postContent: effectivePostContent,
                  comments: chunk,
                  hasImage: Boolean(primaryImage && cIdx === 0),
                  fallbackProfileHint: activeProfile.name,
                });
                const rawArr = await groqParseOrders(
                  groqKey,
                  prompt,
                  primaryImage && cIdx === 0
                    ? { base64: primaryImage.base64, mimeType: primaryImage.mimeType }
                    : undefined
                );
                return mapAiOrders(
                  rawArr,
                  activeProfile,
                  gateType,
                  sellerId,
                  `gq${cIdx}`,
                  false
                );
              })
            );
            for (const orders of batchResults) allGroqOrders.push(...orders);
          }
          parsedOrders = allGroqOrders;
          aiSucceeded = true;
          engineUsed = "groq";
          aiError = undefined;
        } catch (aiErr) {
          aiError = aiErr instanceof Error ? aiErr.message : String(aiErr);
          console.warn("Stage 2 Groq failed:", aiErr);
        }
      }
    }

    const visionDemoComments = [
      "Mèo Ú: Sảnh S2 cho 1 hộp sườn bì chả + 1 trứng ốp la không hành",
      "Minh Khôi: Rào cổng sau Khu B lấy 2 hộp sườn bì ít cơm",
      "Hà Linh: Cổng chính Khu A 1 mẹt bún đậu đầy đủ + 1 ly trà đào",
      "Tuấn Anh: Block C 1 phần đặc biệt như cũ (không rõ trứng)",
    ];
    const audioDemoComments = [
      "Khách ghi âm 1: Rào cổng sau Khu B cho 2 hộp sườn bì không hành + 1 ly trà tắc",
      "Khách ghi âm 2: Sảnh S2 1 hộp sườn bì chả + 1 trứng ốp la giao giúp em",
      "Khách ghi âm 3: Cổng bảo vệ 1 mẹt bún đậu đầy đủ + 1 phần nem chua rán",
    ];

    const batch: OrderBatch | undefined =
      body.batch && typeof body.batch.id === "string"
        ? {
            id: String(body.batch.id),
            label: String(body.batch.label ?? "Đợt đơn"),
            kind: (body.batch.kind as OrderBatchKind) ?? "PASTE",
          }
        : undefined;

    if (aiSucceeded && parsedOrders && !cached && engineUsed !== "fallback") {
      if (AI_RESULT_CACHE.size >= CACHE_SIZE) {
        const oldest = AI_RESULT_CACHE.keys().next().value;
        if (oldest) AI_RESULT_CACHE.delete(oldest);
      }
      AI_RESULT_CACHE.set(cacheKey, {
        orders: parsedOrders,
        engine: engineUsed,
        postContext,
      });
    }

    // Nếu AI đã trả về các đơn nhưng bỏ sót 1-2 bình luận đặt món rõ ràng -> bổ sung an toàn
    if (
      aiSucceeded &&
      parsedOrders &&
      parsedOrders.length > 0 &&
      normalizedComments.length > 0 &&
      allImages.length === 0
    ) {
      const missed = findUncoveredComments(normalizedComments, parsedOrders);
      if (missed.length > 0) {
        const recovered = fallbackParseOrders(
          gateType,
          missed,
          activeProfile,
          sellerId,
          effectivePostContent,
          postContext
        )
          .filter((o) => o.items.some((it) => !it.name.endsWith("(?)")))
          .map((o) => ({
            ...o,
            items: o.items.map((it) => ({
              ...it,
              confidence: Math.min(it.confidence, 0.72),
            })),
            confidenceMin: Math.min(o.confidenceMin, 0.72),
          }));
        parsedOrders = [...parsedOrders, ...recovered];
      }
    }

    if (!aiSucceeded && isLive && normalizedComments.length === 0 && (allImages.length > 0 || audioBase64)) {
      return NextResponse.json(
        {
          error:
            "AI tạm bận nên chưa đọc được ảnh hoặc ghi âm lúc này. Vui lòng thử lại sau vài giây hoặc dán nội dung bình luận.",
        },
        { status: 503 }
      );
    }

    const rawDraftOrders = aiSucceeded
      ? (parsedOrders ?? [])
      : fallbackParseOrders(
          gateType,
          normalizedComments.length > 0
            ? normalizedComments
            : !isLive && allImages.length > 0
              ? visionDemoComments
              : !isLive && audioBase64
                ? audioDemoComments
                : [],
          activeProfile,
          sellerId,
          effectivePostContent,
          postContext
        );

    // Chống trùng lặp mép ảnh (Cross-Screenshot Fuzzy Dedupe) khi bóc từ nhiều ảnh cuộn
    const draftOrders: Order[] = [];
    for (const candidate of rawDraftOrders) {
      const isOverlapDup =
        allImages.length > 1 &&
        draftOrders.some((prev) => {
          const sameCustomer =
            normalizeCustomerKey(prev.customerAlias) ===
            normalizeCustomerKey(candidate.customerAlias);
          if (!sameCustomer) return false;
          const prevSig = prev.rawComment || prev.items.map((i) => `${i.qty} ${i.name}`).join(" ");
          const candSig =
            candidate.rawComment || candidate.items.map((i) => `${i.qty} ${i.name}`).join(" ");
          return computeFuzzySimilarity(prevSig, candSig) >= 0.88;
        });
      if (isOverlapDup) continue;

      // Stage 4: Chặn nhầm số phòng thành số lượng + Công thức Hiệu chuẩn C_final + Explainable Spans
      const { items: safeItems, guarded } = sanitizeRoomNumberAsQty(
        candidate.items,
        candidate.rawComment ?? ""
      );
      const safeTotal = Math.round(
        safeItems.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
      );
      const patchedOrder: Order = {
        ...candidate,
        items: safeItems,
        totalAmount: safeTotal,
      };
      const calibration = calibrateOrderConfidence(
        patchedOrder,
        postContext,
        guarded ? 0.2 : 0
      );
      draftOrders.push({
        ...patchedOrder,
        confidenceMin: calibration.calibrated,
        confidenceBreakdown: calibration.breakdown,
        evidenceSpans: calibration.evidenceSpans,
        ambiguityReasons: calibration.reasons.length > 0 ? calibration.reasons : undefined,
      });
    }

    const zoneAliases = buildZoneAliases(draftOrders.map((o) => o.buildingOrTable));
    for (const o of draftOrders) {
      o.buildingOrTable = canonicalZone(o.buildingOrTable, zoneAliases);
    }

    const postScope = String(body.postId ?? batch?.id ?? "direct");
    const hashedDrafts = draftOrders.map((o) => {
      const normalizedRaw = (
        o.rawComment || o.items.map((i) => `${i.qty}${i.name}`).join(",")
      )
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
      const hashInput = `${sellerId}|${postScope}|${normalizeCustomerKey(o.customerAlias)}|${normalizedRaw}`;
      const commentHash = createHash("sha256").update(hashInput).digest("hex");
      return batch
        ? {
            ...o,
            sellerId,
            commentHash,
            batchId: batch.id,
            batchLabel: batch.label,
            batchKind: batch.kind,
          }
        : { ...o, sellerId, commentHash };
    });

    const { uniqueOrders, skippedCount } = await filterDuplicateOrdersByHash(
      hashedDrafts,
      sellerId
    );

    const orders = await assignUniqueOrderCodes(uniqueOrders, sellerId);
    if (orders.length > 0) {
      await upsertOrders(orders, sellerId);
    }

    return NextResponse.json({
      ok: true,
      engine: engineUsed,
      fastPath: skipAi,
      aiFallback: Boolean(aiError) && engineUsed === "fallback",
      autoSplit: preprocessed.autoSplit,
      normalizedCommentCount: normalizedComments.length,
      postContext,
      agentMeta,
      orders,
      triageActions: triageActions as TriageAction[],
      inquiries: inquiries as InquiryItem[],
      intentStats,
      skippedDuplicates: skippedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể phân tích đơn hàng", details: String(err) },
      { status: 500 }
    );
  }
}
