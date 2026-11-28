import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  buildZoneAliases,
  canonicalZone,
  generateOrderCode,
  normalizeCustomerKey,
  tidyDishName,
} from "@/lib/core-engine";
import { TRUSTED_SELLER } from "@/lib/demo-data";
import {
  buildAgentGeminiPrompt,
  detectMerchantProfile,
  extractQtyAndUnit,
  MERCHANT_PROFILES,
  type MerchantProfile,
} from "@/lib/merchant-agent";
import { getGroqApiKey, groqParseOrders, groqTranscribe } from "@/lib/groq";
import { maskPIIBeforeAI } from "@/lib/privacy";
import {
  assignUniqueOrderCodes,
  filterDuplicateOrdersByHash,
  upsertOrders,
} from "@/lib/server-store";
import type {
  GateType,
  MerchantProfileId,
  Order,
  OrderBatch,
  OrderBatchKind,
  OrderItem,
  SourceBox,
} from "@/types/khop";

// Gemini đọc ảnh/âm thanh có thể mất vài chục giây; mặc định Vercel cắt sớm hơn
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
  if (lower.includes("hàng rào") || lower.includes("rào cổng")) {
    const num = lower.match(/(?:cổng|rào)\s*(\d+)/);
    if (num) return `Rào cổng ${num[1]}`;
    const khu = text.match(/khu\s*([A-Za-z0-9]+)/i);
    return khu ? `Hàng rào Khu ${khu[1].toUpperCase()}` : "Rào cổng";
  }
  if (lower.includes("cổng phụ")) return "Cổng phụ";
  if (lower.includes("cổng bảo vệ") || lower.includes("bảo vệ"))
    return "Cổng bảo vệ";
  if (lower.includes("lễ tân")) return "Lễ tân trệt";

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

/**
 * Adaptive Hybrid Agent Parser
 * Understands FOOD_BOX, DRINK_CAFE, FRUIT_PRODUCE (kg/nửa ký/trái/thùng),
 * and SNACK_GROCERY (hũ/bịch/lốc/chục).
 */
function fallbackParseOrders(
  gateType: GateType,
  rawText: string,
  profile: MerchantProfile
): Order[] {
  const now = new Date().toISOString();

  // Adaptive Condo / KTX / Multi-Venue Parser
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const seqByZone = new Map<string, number>();

  return lines.map((line, index) => {
    const [aliasPart, restPart] = line.includes(":")
      ? [line.split(":")[0].trim(), line.split(":").slice(1).join(":").trim()]
      : [`Khách ${index + 1}`, line];

    const lower = restPart.toLowerCase();
    const dropOff = extractDropOffPoint(restPart);
    const nextSeq =
      (seqByZone.get(dropOff) ?? (dropOff === "Sảnh S2" ? 8 : 0)) + 1;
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

    // Match against the detected merchant profile's menu (supports multiple items per comment!)
    for (const menuItem of profile.menu) {
      for (const kw of menuItem.keywords) {
        const idx = lower.indexOf(kw);
        if (idx !== -1 && !matchedNames.has(menuItem.name)) {
          // Avoid double-matching "sườn bì" when "sườn bì chả" already matched
          if (menuItem.name === "Sườn bì" && matchedNames.has("Sườn bì chả")) {
            break;
          }
          matchedNames.add(menuItem.name);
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
            isUncertain && items.length === 0 ? "AI chưa chắc chắn" : "",
          ].filter(Boolean);

          const unitPrice =
            profile.id === "DRINK_CAFE" && isSizeL && unit === "ly"
              ? menuItem.unitPrice + 5000
              : menuItem.unitPrice;

          items.push({
            id: `it-${index}-${items.length + 1}`,
            name: isUncertain && items.length === 0 ? `${menuItem.name} (?)` : menuItem.name,
            qty,
            unit,
            unitPrice,
            note: itemNotes.join(", ") || undefined,
            confidence: isUncertain ? 0.62 : lower.includes("thêm bì") ? 0.74 : 0.96,
          });
          break;
        }
      }
    }

    // Fallback if comment had no exact catalog keyword (e.g. "lấy 1 phần như cũ")
    if (items.length === 0) {
      const fallbackDish = profile.menu[0];
      const { qty, unit } = extractQtyAndUnit(lower, fallbackDish.defaultUnit);
      items.push({
        id: `it-${index}-1`,
        name: `${fallbackDish.name} (?)`,
        qty,
        unit,
        unitPrice: fallbackDish.unitPrice,
        note: [...mods, "AI chưa chắc món"].join(", "),
        confidence: 0.6,
      });
    }

    const totalAmount = Math.round(
      items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0)
    );
    const confidenceMin = Math.min(...items.map((i) => i.confidence));

    return {
      id: `ord-${Date.now()}-${index}`,
      sellerId: TRUSTED_SELLER.id,
      gateType: "CONDO",
      orderCode,
      customerAlias: aliasPart,
      buildingOrTable: dropOff,
      items,
      totalAmount,
      paidAmount: 0,
      status: "PENDING",
      confidenceMin,
      rawComment: line,
      createdAt: now,
      updatedAt: now,
    };
  });
}

function parseSourceBox(value: unknown): SourceBox | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const nums = value.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) return undefined;
  const [ymin, xmin, ymax, xmax] = nums.map((n) => Math.min(1000, Math.max(0, n)));
  if (ymax <= ymin || xmax <= xmin) return undefined;
  return [ymin, xmin, ymax, xmax];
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

/**
 * Các dòng comment trong đầu vào mà không đơn nào của AI trích từ đó ra.
 * So theo tỉ lệ từ trùng (AI có thể chép comment hơi khác nguyên văn), mỗi đơn AI chỉ khớp một dòng.
 */
function findUncoveredLines(text: string, orders: Order[]): string[] {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => normalizeForMatch(l).length >= 6);
  if (lines.length <= 1) return [];

  const lineTokens = lines.map((l) => new Set(normalizeForMatch(l).split(" ")));
  const used = new Set<number>();
  for (const o of orders) {
    const rawTokens = normalizeForMatch(o.rawComment ?? "").split(" ").filter(Boolean);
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
    if (best >= 0 && bestScore >= 0.6) used.add(best);
  }
  // Không có rawComment nào khớp được thì không đoán, tránh tạo trùng cả loạt
  if (used.size === 0) return [];
  return lines.filter((_, i) => !used.has(i));
}

/** Danh sách dài hơn mức này đi thẳng bộ bóc nhanh (gói AI miễn phí không đủ token mỗi phút) */
const AI_MAX_LINES = Number(process.env.AI_MAX_LINES ?? 40);
const AI_CACHE_SIZE = 50;
const AI_RESULT_CACHE = new Map<
  string,
  { orders: Order[]; engine: "groq" | "gemini" | "fallback"; textForParsing: string }
>();

const PRIVATE_FLOOR = /[,\s-]*\b(?:tầng|tang|lầu|lau)\s*\d{1,2}\b/gi;
const AMBIGUOUS_PHRASES = /như cũ|nhu cu|không rõ|khong ro|giống hôm qua|như hôm qua|tùy shop|tuỳ shop/;

function mapAiOrders(
  rawArr: unknown[],
  activeProfile: MerchantProfile,
  gateType: GateType,
  idPrefix: string,
  keepSourceBox: boolean
): Order[] {
  const now = new Date().toISOString();
  let seq = 9;
  return rawArr
    .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === "object")
    .map((o, idx) => {
      const rawItems = Array.isArray(o.items) ? (o.items as Partial<OrderItem>[]) : [];
      const items: OrderItem[] = rawItems.map((item, iIdx) => ({
        id: `${idPrefix}-${Date.now()}-${idx}-${iIdx}`,
        name: tidyDishName(String(item.name ?? "Món")),
        qty: Math.max(0.1, Number(item.qty ?? 1) || 1),
        unit: item.unit ? String(item.unit) : activeProfile.defaultUnit,
        unitPrice: Math.max(5000, Number(item.unitPrice ?? 40000) || 40000),
        note: item.note ? String(item.note) : undefined,
        confidence: typeof item.confidence === "number" ? item.confidence : 0.92,
      }));
      // Model không phải lúc nào cũng hạ độ tin cậy cho câu mơ hồ: ép xuống để thẻ đơn bật màu vàng
      const raw = String(o.rawComment ?? "").toLowerCase();
      if (AMBIGUOUS_PHRASES.test(raw)) {
        for (const it of items) it.confidence = Math.min(it.confidence, 0.7);
      }
      const totalAmount = Math.round(items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0));
      // Ảnh chụp và ghi âm không che được trên trình duyệt, nên che lại PII trong kết quả AI
      // trước khi lưu: server chỉ giữ comment đã ẩn SĐT/phòng, điểm nhận chỉ giữ phần công khai
      const buildingOrTable =
        String(o.buildingOrTable || "Sảnh S2")
          .replace(PRIVATE_FLOOR, "")
          .replace(/\s{2,}/g, " ")
          .trim() || "Sảnh S2";
      const rawComment = o.rawComment ? maskPIIBeforeAI(String(o.rawComment)).maskedText : undefined;
      return {
        id: `ord-${idPrefix}-${Date.now()}-${idx}`,
        sellerId: TRUSTED_SELLER.id,
        gateType,
        orderCode: generateOrderCode(gateType, buildingOrTable, seq++),
        customerAlias: String(o.customerAlias || buildingOrTable),
        buildingOrTable,
        items,
        totalAmount,
        paidAmount: 0,
        status: "PENDING",
        confidenceMin: items.length > 0 ? Math.min(...items.map((i) => i.confidence)) : 0.9,
        rawComment,
        sourceBox: keepSourceBox ? parseSourceBox(o.sourceBox) : undefined,
        createdAt: now,
        updatedAt: now,
      } satisfies Order;
    })
    .filter((o) => o.items.length > 0);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const gateType: GateType = "CONDO";
    const profilePreference: MerchantProfileId = body.merchantProfile || "AUTO";
    const maskedText: string = String(body.maskedText ?? "").trim();
    const imageBase64: string | undefined = body.imageBase64;
    const imageMimeType: string | undefined = body.imageMimeType;
    const audioBase64: string | undefined = body.audioBase64;
    const audioMimeType: string | undefined = body.audioMimeType;

    if (!maskedText && !imageBase64 && !audioBase64) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung comment, âm thanh, file hoặc tải ảnh." },
        { status: 400 }
      );
    }

    // Stage 1: Adaptive AI Agent detects venue & selling units
    const agentMeta = detectMerchantProfile(maskedText, profilePreference);
    const activeProfile = MERCHANT_PROFILES[agentMeta.profileId];

    const groqKey = getGroqApiKey();
    const apiKey = process.env.GEMINI_API_KEY;
    const hasGeminiKey = Boolean(apiKey && !apiKey.includes("your_gemini"));
    let parsedOrders: Order[] | null = null;
    let engineUsed: "groq" | "gemini" | "fallback" = "fallback";
    let aiError: string | undefined;
    // Văn bản dùng để bóc đơn; với ghi âm qua Groq sẽ được thay bằng bản chép lời đã che PII
    let textForParsing = maskedText;

    // Gói AI miễn phí giới hạn token mỗi phút: bóc lại cùng nội dung thì dùng kết quả đã có,
    // còn danh sách quá dài thì đi thẳng bộ bóc nhanh để dành lượt AI cho các lần bóc thường
    const cacheKey = createHash("sha256")
      .update([agentMeta.profileId, maskedText, imageBase64?.length ?? 0, imageBase64?.slice(0, 2000) ?? "", audioBase64?.length ?? 0, audioBase64?.slice(0, 2000) ?? ""].join("|"))
      .digest("hex");
    const lineCount = maskedText.split(/\n+/).filter((l) => l.trim()).length;
    const cached = AI_RESULT_CACHE.get(cacheKey);
    const skipAi = lineCount > AI_MAX_LINES && !imageBase64 && !audioBase64;

    if (cached) {
      parsedOrders = cached.orders.map((o, i) => ({
        ...o,
        id: `ord-${Date.now()}-${i}`,
        items: o.items.map((it) => ({ ...it })),
      }));
      textForParsing = cached.textForParsing;
      engineUsed = cached.engine;
    }

    if (!parsedOrders && groqKey && !skipAi) {
      try {
        if (audioBase64 && audioMimeType) {
          const vocabulary = `Đặt món: ${activeProfile.menu.map((m) => m.name).join(", ")}. Điểm nhận: Sảnh S1, Sảnh S2, Tháp B, Rào cổng sau Khu B, Cổng chính Khu A, Block C, Tòa BA4, Lễ tân, Cổng bảo vệ.`;
          const transcript = await groqTranscribe(groqKey, audioBase64, audioMimeType, vocabulary);
          // Ghi âm đi thẳng lên server nên che SĐT/phòng ở đây, trước khi gửi cho model bóc đơn
          const maskedTranscript = maskPIIBeforeAI(transcript).maskedText;
          textForParsing = [maskedText, maskedTranscript].filter(Boolean).join("\n");
        }
        const prompt = buildAgentGeminiPrompt(activeProfile, textForParsing, {
          hasImage: Boolean(imageBase64),
        });
        const rawArr = await groqParseOrders(
          groqKey,
          prompt,
          imageBase64 && imageMimeType
            ? { base64: imageBase64, mimeType: imageMimeType }
            : undefined
        );
        if (rawArr.length > 0) {
          // Chưa kiểm chứng quy ước tọa độ khung của model vision trên Groq, nên không cắt ảnh theo sourceBox
          const mapped = mapAiOrders(rawArr, activeProfile, gateType, "gq", false);
          if (mapped.length > 0) {
            parsedOrders = mapped;
            engineUsed = "groq";
          }
        }
      } catch (aiErr) {
        aiError = aiErr instanceof Error ? aiErr.message : String(aiErr);
        console.warn("Groq API fallback triggered:", aiErr);
      }
    }

    if (!parsedOrders && hasGeminiKey && !skipAi) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey!);
        const model = genAI.getGenerativeModel({
          model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
          generationConfig: { responseMimeType: "application/json" },
        });

        const prompt = buildAgentGeminiPrompt(activeProfile, maskedText, {
          hasImage: Boolean(imageBase64),
        });

        const parts: Array<
          string | { inlineData: { data: string; mimeType: string } }
        > = [prompt];
        if (imageBase64 && imageMimeType) {
          parts.push({
            inlineData: { data: imageBase64, mimeType: imageMimeType },
          });
        }
        if (audioBase64 && audioMimeType) {
          parts.push({
            inlineData: { data: audioBase64, mimeType: audioMimeType },
          });
        }

        const result = await model.generateContent(parts);
        const rawArr = JSON.parse(result.response.text());

        if (Array.isArray(rawArr) && rawArr.length > 0) {
          const mapped = mapAiOrders(rawArr, activeProfile, gateType, "gm", true);
          if (mapped.length > 0) {
            parsedOrders = mapped;
            engineUsed = "gemini";
          }
          aiError = undefined;
        }
      } catch (aiErr) {
        aiError = aiErr instanceof Error ? aiErr.message : String(aiErr);
        console.warn("Gemini API fallback triggered:", aiErr);
      }
    }

    const visionDemoText = `Mèo Ú: Sảnh S2 cho 1 hộp sườn bì chả + 1 trứng ốp la không hành
Minh Khôi: Rào cổng sau Khu B lấy 2 hộp sườn bì ít cơm
Hà Linh: Cổng chính Khu A 1 mẹt bún đậu đầy đủ + 1 ly trà đào
Tuấn Anh: Block C 1 phần đặc biệt như cũ (không rõ trứng)`;

    const audioDemoText = `Khách ghi âm 1: Rào cổng sau Khu B cho 2 hộp sườn bì không hành + 1 ly trà tắc
Khách ghi âm 2: Sảnh S2 1 hộp sườn bì chả + 1 trứng ốp la giao giúp em
Khách ghi âm 3: Cổng bảo vệ 1 mẹt bún đậu đầy đủ + 1 phần nem chua rán`;

    const batch: OrderBatch | undefined =
      body.batch && typeof body.batch.id === "string"
        ? {
            id: String(body.batch.id),
            label: String(body.batch.label ?? "Đợt đơn"),
            kind: (body.batch.kind as OrderBatchKind) ?? "PASTE",
          }
        : undefined;

    if (parsedOrders && !cached && engineUsed !== "fallback") {
      if (AI_RESULT_CACHE.size >= AI_CACHE_SIZE) {
        const oldest = AI_RESULT_CACHE.keys().next().value;
        if (oldest) AI_RESULT_CACHE.delete(oldest);
      }
      AI_RESULT_CACHE.set(cacheKey, { orders: parsedOrders, engine: engineUsed, textForParsing });
    }

    // AI đôi khi gộp hoặc bỏ sót comment khi dán nhiều dòng: comment nào không có trong kết quả AI
    // thì bóc bổ sung bằng parser dự phòng (gắn "AI chưa chắc" nếu không rõ món) để không mất đơn nào
    if (parsedOrders && textForParsing && !imageBase64) {
      const missedLines = findUncoveredLines(textForParsing, parsedOrders);
      if (missedLines.length > 0) {
        // Chỉ bóc bổ sung dòng có món nhận ra được: "còn không chị?", "ngon quá" không phải đơn
        const recovered = fallbackParseOrders(gateType, missedLines.join("\n"), activeProfile)
          .filter((o) => o.items.some((it) => !it.name.endsWith("(?)")))
          .map(
          (o) => ({
            ...o,
            items: o.items.map((it) => ({ ...it, confidence: Math.min(it.confidence, 0.7) })),
            confidenceMin: Math.min(o.confidenceMin, 0.7),
          })
        );
        parsedOrders = [...parsedOrders, ...recovered];
      }
    }

    const draftOrders =
      parsedOrders ??
      fallbackParseOrders(
        gateType,
        textForParsing ||
          (imageBase64 ? visionDemoText : audioBase64 ? audioDemoText : ""),
        activeProfile
      );
    // Gộp điểm giao viết tắt trong cùng đợt ("S2" → "Sảnh S2") để lọc và gom chuyến đúng
    const zoneAliases = buildZoneAliases(draftOrders.map((o) => o.buildingOrTable));
    for (const o of draftOrders) o.buildingOrTable = canonicalZone(o.buildingOrTable, zoneAliases);

    const postScope = String(body.postId ?? batch?.id ?? "direct");
    const hashedDrafts = draftOrders.map((o) => {
      const normalizedRaw = (o.rawComment || o.items.map((i) => `${i.qty}${i.name}`).join(","))
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
      const hashInput = `${postScope}|${normalizeCustomerKey(o.customerAlias)}|${normalizedRaw}`;
      const commentHash = createHash("sha256").update(hashInput).digest("hex");
      return batch
        ? {
            ...o,
            commentHash,
            batchId: batch.id,
            batchLabel: batch.label,
            batchKind: batch.kind,
          }
        : { ...o, commentHash };
    });

    const { uniqueOrders, skippedCount } =
      await filterDuplicateOrdersByHash(hashedDrafts);

    const orders = await assignUniqueOrderCodes(uniqueOrders);
    if (orders.length > 0) {
      await upsertOrders(orders);
    }

    return NextResponse.json({
      ok: true,
      engine: engineUsed,
      fastPath: skipAi,
      // Chỉ báo có lỗi AI (không lộ chi tiết) để giao diện biết đang dùng parser dự phòng
      aiFallback: Boolean(aiError) && engineUsed === "fallback",
      agentMeta,
      orders,
      skippedDuplicates: skippedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể phân tích đơn hàng", details: String(err) },
      { status: 500 }
    );
  }
}
