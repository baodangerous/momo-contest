import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { generateOrderCode } from "@/lib/core-engine";
import { COUNTER_MENU, COUNTER_SELLER, TRUSTED_SELLER } from "@/lib/demo-data";
import { upsertOrders } from "@/lib/server-store";
import type { GateType, Order, OrderItem } from "@/types/khop";

function parseVietnameseNumber(text: string): number {
  const lower = text.toLowerCase();
  const digit = lower.match(/\d+/);
  if (digit) return Math.max(1, Number(digit[0]));
  if (lower.includes("một") || lower.includes("mot")) return 1;
  if (lower.includes("hai")) return 2;
  if (lower.includes("ba")) return 3;
  if (lower.includes("bốn") || lower.includes("bon")) return 4;
  if (lower.includes("năm") || lower.includes("nam")) return 5;
  return 1;
}

/**
 * Deterministic fallback parser when GEMINI_API_KEY is not configured or rate-limited.
 * Handles both Condo comments (Tab 1) and Counter voice transcripts (Tab 3).
 */
function fallbackParseOrders(gateType: GateType, rawText: string): Order[] {
  const now = new Date().toISOString();

  if (gateType === "COUNTER") {
    const lower = rawText.toLowerCase();
    const tableMatch = lower.match(/bàn\s*(\d+)|ban\s*(\d+)/i);
    const tableNum = tableMatch ? tableMatch[1] || tableMatch[2] : "3";
    const tableLabel = `Bàn ${tableNum}`;
    const items: OrderItem[] = [];

    const menuMatchers = [
      { keywords: ["tái", "tai"], menu: COUNTER_MENU[0] },
      { keywords: ["đặc biệt", "dac biet"], menu: COUNTER_MENU[1] },
      { keywords: ["gà", "ga"], menu: COUNTER_MENU[2] },
      { keywords: ["trà đá", "tra da"], menu: COUNTER_MENU[3] },
      { keywords: ["quẩy", "quay"], menu: COUNTER_MENU[4] },
      { keywords: ["nước ngọt", "coca", "pepsi"], menu: COUNTER_MENU[5] },
    ];

    for (const entry of menuMatchers) {
      for (const kw of entry.keywords) {
        const idx = lower.indexOf(kw);
        if (idx !== -1) {
          const prefix = lower.slice(Math.max(0, idx - 14), idx);
          const qty = parseVietnameseNumber(prefix);
          items.push({
            id: `ci-${Date.now()}-${items.length}`,
            name: entry.menu.name,
            qty,
            unitPrice: entry.menu.unitPrice,
            confidence: 0.96,
          });
          break;
        }
      }
    }

    if (items.length === 0) {
      items.push({
        id: `ci-${Date.now()}-0`,
        name: "Phở tái",
        qty: 2,
        unitPrice: 45000,
        confidence: 0.95,
      });
      items.push({
        id: `ci-${Date.now()}-1`,
        name: "Trà đá",
        qty: 1,
        unitPrice: 5000,
        confidence: 0.98,
      });
    }

    const totalAmount = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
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

  // CONDO gate parser
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

function extractDropOffPoint(text: string): string {
  const lower = text.toLowerCase();

  // 1. Fence / Gate drop-off (KTX / Khu trọ / Chung cư)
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
  if (lower.includes("cổng bảo vệ") || lower.includes("bảo vệ")) return "Cổng bảo vệ";
  if (lower.includes("lễ tân")) return "Lễ tân trệt";

  // 2. Named buildings / towers / blocks / dorm houses (Nhà E2, Tòa BA4, Block C, Tháp B, Sảnh S2)
  const namedTower = text.match(
    /\b(sảnh|tòa|toa|nhà|nha|block|tháp|thap|khu)\s+([A-Za-z]{1,2}\d{0,2})\b/i
  );
  if (namedTower) {
    const label = namedTower[1].charAt(0).toUpperCase() + namedTower[1].slice(1).toLowerCase();
    return `${label} ${namedTower[2].toUpperCase()}`;
  }

  // 3. Standalone building code like S1, S2, BA4, E2, A1, B3
  const codeOnly = text.toUpperCase().match(/\b([SABCET]\d{1,2}|BA\d)\b/);
  if (codeOnly) {
    return codeOnly[1].startsWith("S") ? `Sảnh ${codeOnly[1]}` : `Tòa ${codeOnly[1]}`;
  }

  return "Điểm giao chung";
}

  const seqByZone = new Map<string, number>();

  return lines.map((line, index) => {
    const [aliasPart, restPart] = line.includes(":")
      ? [line.split(":")[0].trim(), line.split(":").slice(1).join(":").trim()]
      : [`Khách ${index + 1}`, line];

    const lower = restPart.toLowerCase();
    const dropOff = extractDropOffPoint(restPart);
    const nextSeq = (seqByZone.get(dropOff) ?? (dropOff === "Sảnh S2" ? 8 : 0)) + 1;
    seqByZone.set(dropOff, nextSeq);
    const orderCode = generateOrderCode("CONDO", dropOff, nextSeq);

    const items: OrderItem[] = [];
    const hasNoOnion = lower.includes("không hành") || lower.includes("ko hành");
    const hasLessRice = lower.includes("ít cơm");
    const hasLessFat = lower.includes("ít mỡ");
    const isUncertain =
      lower.includes("như cũ") ||
      lower.includes("không rõ") ||
      lower.includes("giống hôm qua") ||
      lower.includes("gì ngon") ||
      lower.includes("?");

    const noteParts = [
      hasNoOnion ? "Không hành" : "",
      hasLessRice ? "Ít cơm" : "",
      hasLessFat ? "Ít mỡ" : "",
      isUncertain ? "AI chưa chắc món" : "",
    ].filter(Boolean);

    const qtyMatch = restPart.match(/\b([1-5])\s*(?:phần|suất|cơm|sườn|sbc|bún|trà|ts|bánh|btt|mì)/i);
    const mainQty = qtyMatch ? Number(qtyMatch[1]) : 1;

    if (lower.includes("bún đậu") || lower.includes("bun dau")) {
      items.push({
        id: `it-${index}-1`,
        name: "Bún đậu đầy đủ",
        qty: mainQty,
        unitPrice: 45000,
        note: noteParts.join(", ") || undefined,
        confidence: isUncertain ? 0.65 : 0.95,
      });
    } else if (lower.includes("trà sữa") || lower.includes("ts trân châu") || lower.includes("tra sua")) {
      items.push({
        id: `it-${index}-1`,
        name: "Trà sữa trân châu",
        qty: mainQty,
        unitPrice: 30000,
        note: noteParts.join(", ") || undefined,
        confidence: isUncertain ? 0.65 : 0.96,
      });
    } else if (lower.includes("bánh tráng") || lower.includes("btt")) {
      items.push({
        id: `it-${index}-1`,
        name: "Bánh tráng trộn",
        qty: mainQty,
        unitPrice: 25000,
        note: noteParts.join(", ") || undefined,
        confidence: isUncertain ? 0.65 : 0.95,
      });
    } else if (lower.includes("mì trộn") || lower.includes("mi tron")) {
      items.push({
        id: `it-${index}-1`,
        name: "Mì trộn tóp mỡ",
        qty: mainQty,
        unitPrice: 35000,
        note: noteParts.join(", ") || undefined,
        confidence: isUncertain ? 0.65 : 0.94,
      });
    } else if (lower.includes("đặc biệt") || isUncertain) {
      items.push({
        id: `it-${index}-1`,
        name: isUncertain ? "Sườn đặc biệt (?)" : "Sườn đặc biệt",
        qty: mainQty,
        unitPrice: 55000,
        note: noteParts.join(", ") || undefined,
        confidence: isUncertain ? 0.62 : 0.94,
      });
    } else if (lower.includes("sườn bì chả") || lower.includes("sbc") || lower.includes("suon bi cha")) {
      items.push({
        id: `it-${index}-1`,
        name: "Sườn bì chả",
        qty: mainQty,
        unitPrice: 45000,
        note: noteParts.join(", ") || undefined,
        confidence: 0.96,
      });
    } else if (lower.includes("sườn chả")) {
      items.push({
        id: `it-${index}-1`,
        name: "Sườn chả",
        qty: mainQty,
        unitPrice: 45000,
        note: noteParts.join(", ") || undefined,
        confidence: 0.93,
      });
    } else {
      items.push({
        id: `it-${index}-1`,
        name: "Sườn bì",
        qty: mainQty,
        unitPrice: 40000,
        note: noteParts.join(", ") || undefined,
        confidence: lower.includes("thêm bì") ? 0.74 : 0.95,
      });
    }

    if (lower.includes("ốp la") || lower.includes("op la")) {
      items.push({ id: `it-${index}-2`, name: "Trứng ốp la", qty: 1, unitPrice: 10000, confidence: 0.98 });
    }
    if (lower.includes("canh chua")) {
      items.push({ id: `it-${index}-3`, name: "Canh chua", qty: 1, unitPrice: 15000, confidence: 0.95 });
    }
    if (lower.includes("trà tắc")) {
      items.push({ id: `it-${index}-4`, name: "Trà tắc", qty: 1, unitPrice: 15000, confidence: 0.97 });
    }
    if (lower.includes("nem chua") || lower.includes("thêm nem")) {
      items.push({ id: `it-${index}-5`, name: "Nem chua rán", qty: 1, unitPrice: 15000, confidence: 0.96 });
    }
    if (lower.includes("trà đào")) {
      items.push({ id: `it-${index}-6`, name: "Trà đào", qty: 1, unitPrice: 20000, confidence: 0.97 });
    }

    const totalAmount = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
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
            ? `Bạn là AI bóc đơn cho Quầy quán (Phở tái 45000, Phở đặc biệt 55000, Phở gà 45000, Trà đá 5000, Quẩy nóng 10000, Nước ngọt 15000).
Trả về JSON array các đơn hàng theo schema:
[{"customerAlias":"Bàn 3","buildingOrTable":"Bàn 3","items":[{"name":"Phở tái","qty":2,"unitPrice":45000,"note":"","confidence":0.95}]}]
Đầu vào: ${maskedText}`
            : `Bạn là AI bóc đơn đồ ăn Chung cư / KTX / Khu trọ (Sườn bì 40000, Sườn bì chả 45000, Sườn chả 45000, Sườn đặc biệt 55000, Trứng ốp la 10000, Canh chua 15000, Trà tắc 15000, Bún đậu 45000, Trà sữa 30000).
Lưu ý: các token [PHONE_MASKED_*] và [UNIT_MASKED_*] là thông tin riêng tư (SĐT, số phòng, tầng/lầu, hẻm) đã được ẩn danh — bỏ qua chúng, CHỈ giữ điểm nhận công khai (VD: "Sảnh S2", "Rào cổng sau Khu B", "Cổng chính Khu A", "Tòa BA4", "Block C", "Lễ tân trệt", "Cổng bảo vệ").
Nếu món nào mơ hồ (VD: "như cũ", "không rõ"), đặt confidence < 0.75.
Trả về JSON array:
[{"customerAlias":"Mèo Ú","buildingOrTable":"Sảnh S2","items":[{"name":"Sườn bì chả","qty":1,"unitPrice":45000,"note":"Không hành","confidence":0.95}]}]
Đầu vào: ${maskedText}`;

        const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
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
        const text = result.response.text();
        const rawArr = JSON.parse(text);

        if (Array.isArray(rawArr) && rawArr.length > 0) {
          const now = new Date().toISOString();
          let seq = gateType === "CONDO" ? 9 : 1;
          parsedOrders = rawArr.map((o, idx) => {
            const items: OrderItem[] = (o.items ?? []).map(
              (item: Partial<OrderItem>, iIdx: number) => ({
                id: `gm-${Date.now()}-${idx}-${iIdx}`,
                name: String(item.name ?? "Món"),
                qty: Math.max(1, Number(item.qty ?? 1)),
                unitPrice: Math.max(5000, Number(item.unitPrice ?? 40000)),
                note: item.note ? String(item.note) : undefined,
                confidence:
                  typeof item.confidence === "number" ? item.confidence : 0.92,
              })
            );
            const totalAmount = items.reduce(
              (sum, it) => sum + it.qty * it.unitPrice,
              0
            );
            const buildingOrTable = String(
              o.buildingOrTable || (gateType === "COUNTER" ? "Bàn 3" : "Sảnh S2")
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

    const visionDemoText = `Mèo Ú: Sảnh S2 cho 1 sườn bì chả + 1 trứng ốp la không hành
Minh Khôi: Rào cổng sau Khu B lấy 2 sườn bì ít cơm
Hà Linh: Cổng chính Khu A 1 bún đậu đầy đủ + 1 trà đào
Tuấn Anh: Block C 1 phần đặc biệt như cũ (không rõ trứng)`;

    const audioDemoText = `Khách ghi âm 1: Rào cổng sau Khu B cho 2 sườn bì không hành + 1 trà tắc
Khách ghi âm 2: Sảnh S2 1 sườn bì chả + 1 trứng ốp la giao giúp em
Khách ghi âm 3: Cổng bảo vệ 1 bún đậu đầy đủ + 1 nem chua rán`;

    const orders =
      parsedOrders ??
      fallbackParseOrders(
        gateType,
        maskedText ||
          (imageBase64 ? visionDemoText : audioBase64 ? audioDemoText : "")
      );
    await upsertOrders(orders);

    return NextResponse.json({
      ok: true,
      engine: engineUsed,
      orders,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể phân tích đơn hàng", details: String(err) },
      { status: 500 }
    );
  }
}

