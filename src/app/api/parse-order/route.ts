import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { generateOrderCode } from "@/lib/core-engine";
import { COUNTER_MENU, COUNTER_SELLER, TRUSTED_SELLER } from "@/lib/demo-data";
import {
  buildAgentGeminiPrompt,
  detectMerchantProfile,
  extractQtyAndUnit,
  MERCHANT_PROFILES,
  type MerchantProfile,
} from "@/lib/merchant-agent";
import { upsertOrders } from "@/lib/server-store";
import type { GateType, MerchantProfileId, Order, OrderItem } from "@/types/khop";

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
 * SNACK_GROCERY (hũ/bịch/lốc/chục), and COUNTER voice orders.
 */
function fallbackParseOrders(
  gateType: GateType,
  rawText: string,
  profile: MerchantProfile
): Order[] {
  const now = new Date().toISOString();

  if (gateType === "COUNTER") {
    const lower = rawText.toLowerCase();
    const tableMatch = lower.match(/bàn\s*(\d+)|ban\s*(\d+)/i);
    const tableNum = tableMatch ? tableMatch[1] || tableMatch[2] : "3";
    const tableLabel = `Bàn ${tableNum}`;
    const items: OrderItem[] = [];

    const menuMatchers = [
      { keywords: ["tái", "tai"], menu: COUNTER_MENU[0], unit: "tô" },
      { keywords: ["đặc biệt", "dac biet"], menu: COUNTER_MENU[1], unit: "tô" },
      { keywords: ["gà", "ga"], menu: COUNTER_MENU[2], unit: "tô" },
      { keywords: ["trà đá", "tra da"], menu: COUNTER_MENU[3], unit: "ly" },
      { keywords: ["quẩy", "quay"], menu: COUNTER_MENU[4], unit: "đĩa" },
      { keywords: ["nước ngọt", "coca", "pepsi"], menu: COUNTER_MENU[5], unit: "lon" },
    ];

    for (const entry of menuMatchers) {
      for (const kw of entry.keywords) {
        const idx = lower.indexOf(kw);
        if (idx !== -1) {
          const prefix = lower.slice(Math.max(0, idx - 16), idx + kw.length);
          const { qty, unit } = extractQtyAndUnit(prefix, entry.unit);
          items.push({
            id: `ci-${Date.now()}-${items.length}`,
            name: entry.menu.name,
            qty,
            unit,
            unitPrice: entry.menu.unitPrice,
            confidence: 0.96,
          });
          break;
        }
      }
    }

    if (items.length === 0) {
      items.push(
        { id: `ci-${Date.now()}-0`, name: "Phở tái", qty: 2, unit: "tô", unitPrice: 45000, confidence: 0.95 },
        { id: `ci-${Date.now()}-1`, name: "Trà đá", qty: 1, unit: "ly", unitPrice: 5000, confidence: 0.98 }
      );
    }

    const totalAmount = Math.round(
      items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0)
    );
    return [
      {
        id: `ord-counter-${Date.now()}`,
        sellerId: COUNTER_SELLER.id,
        gateType: "COUNTER",
        orderCode: generateOrderCode("COUNTER", tableLabel, Number(tableNum)),
        customerAlias: tableLabel,
        buildingOrTable: tableLabel,
        items,
        totalAmount,
        paidAmount: 0,
        status: "PENDING",
        confidenceMin: Math.min(...items.map((i) => i.confidence)),
        rawComment: rawText,
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const gateType: GateType = body.gateType === "COUNTER" ? "COUNTER" : "CONDO";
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

    const apiKey = process.env.GEMINI_API_KEY;
    const hasRealKey = Boolean(apiKey && !apiKey.includes("your_gemini"));
    let parsedOrders: Order[] | null = null;
    let engineUsed: "gemini" | "fallback" = "fallback";

    if (hasRealKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey!);
        const model = genAI.getGenerativeModel({
          model: "gemini-2.0-flash",
          generationConfig: { responseMimeType: "application/json" },
        });

        const prompt =
          gateType === "COUNTER"
            ? `Bạn là AI bóc đơn cho Quầy quán (Phở tái 45000/tô, Phở đặc biệt 55000/tô, Phở gà 45000/tô, Trà đá 5000/ly, Quẩy nóng 10000/đĩa, Nước ngọt 15000/lon).
Trả về JSON array:
[{"customerAlias":"Bàn 3","buildingOrTable":"Bàn 3","items":[{"name":"Phở tái","qty":2,"unit":"tô","unitPrice":45000,"note":"","confidence":0.95}]}]
Đầu vào: ${maskedText}`
            : buildAgentGeminiPrompt(activeProfile, maskedText);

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
          const now = new Date().toISOString();
          let seq = gateType === "CONDO" ? 9 : 1;
          parsedOrders = rawArr.map((o, idx) => {
            const items: OrderItem[] = (o.items ?? []).map(
              (item: Partial<OrderItem>, iIdx: number) => ({
                id: `gm-${Date.now()}-${idx}-${iIdx}`,
                name: String(item.name ?? "Món"),
                qty: Math.max(0.1, Number(item.qty ?? 1)),
                unit: item.unit ? String(item.unit) : activeProfile.defaultUnit,
                unitPrice: Math.max(5000, Number(item.unitPrice ?? 40000)),
                note: item.note ? String(item.note) : undefined,
                confidence:
                  typeof item.confidence === "number" ? item.confidence : 0.92,
              })
            );
            const totalAmount = Math.round(
              items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0)
            );
            const buildingOrTable = String(
              o.buildingOrTable ||
                (gateType === "COUNTER" ? "Bàn 3" : "Sảnh S2")
            );
            return {
              id: `ord-gm-${Date.now()}-${idx}`,
              sellerId:
                gateType === "COUNTER" ? COUNTER_SELLER.id : TRUSTED_SELLER.id,
              gateType,
              orderCode: generateOrderCode(gateType, buildingOrTable, seq++),
              customerAlias: String(o.customerAlias || buildingOrTable),
              buildingOrTable,
              items,
              totalAmount,
              paidAmount: 0,
              status: "PENDING",
              confidenceMin:
                items.length > 0
                  ? Math.min(...items.map((i) => i.confidence))
                  : 0.9,
              createdAt: now,
              updatedAt: now,
            };
          });
          engineUsed = "gemini";
        }
      } catch (aiErr) {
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

    const orders =
      parsedOrders ??
      fallbackParseOrders(
        gateType,
        maskedText ||
          (imageBase64 ? visionDemoText : audioBase64 ? audioDemoText : ""),
        activeProfile
      );
    await upsertOrders(orders);

    return NextResponse.json({
      ok: true,
      engine: engineUsed,
      agentMeta,
      orders,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể phân tích đơn hàng", details: String(err) },
      { status: 500 }
    );
  }
}
