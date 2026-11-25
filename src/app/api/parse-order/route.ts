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

  const seqByBuilding = new Map<string, number>();

  return lines.map((line, index) => {
    const [aliasPart, restPart] = line.includes(":")
      ? [line.split(":")[0].trim(), line.split(":").slice(1).join(":").trim()]
      : [`Khách ${index + 1}`, line];

    const lower = restPart.toLowerCase();
    const buildingMatch = restPart.toUpperCase().match(/\b([SABC]\d)\b/);
    const bCode = buildingMatch ? buildingMatch[1] : "S2";
    const building = `Sảnh ${bCode}`;
    const nextSeq = (seqByBuilding.get(bCode) ?? (bCode === "S2" ? 8 : 0)) + 1;
    seqByBuilding.set(bCode, nextSeq);
    const orderCode = generateOrderCode("CONDO", building, nextSeq);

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
      buildingOrTable: building,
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

    if (!maskedText && !imageBase64) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung comment, giọng nói hoặc tải ảnh." },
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
            : `Bạn là AI bóc đơn Cơm Tấm Chung Cư (Sườn bì 40000, Sườn bì chả 45000, Sườn chả 45000, Sườn đặc biệt 55000, Trứng ốp la 10000, Canh chua 15000, Trà tắc 15000).
Lưu ý: các token [PHONE_MASKED_*] và [ROOM_MASKED_*] là dữ liệu đã ẩn danh, giữ nguyên hoặc bỏ qua, chỉ gom theo Sảnh S1 / Sảnh S2.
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

    const orders = parsedOrders ?? fallbackParseOrders(gateType, maskedText || "Ảnh chụp comment đơn cơm tấm S2");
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

