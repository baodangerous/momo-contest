import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { formatVND } from "@/lib/core-engine";
import { getGroqApiKey, groqChat, groqChatStream, type ChatTurn } from "@/lib/groq";
import { maskPIIBeforeAI } from "@/lib/privacy";
import type { AssistantFacts } from "@/lib/assistant-context";

/**
 * Trợ lý hỏi đáp Tin Ting.
 * Nhận câu hỏi + ngữ cảnh đơn hàng (đã bỏ SĐT, số phòng ngay trên trình duyệt).
 * Thứ tự: Groq → Gemini → bộ trả lời dự phòng tính từ số liệu có sẵn.
 */

const MAX_QUESTION = 600;
const MAX_CONTEXT = 20_000;
const MAX_HISTORY_TURNS = 8;

const SYSTEM_PROMPT = `Bạn là "Trợ lý Tin Ting", trợ lý AI cho người bán đồ ăn online trong nhóm chung cư, KTX, khu trọ.
Bạn trả lời câu hỏi của chủ quán về đơn hàng, tiền thu, giao dịch tiền về, doanh thu theo ngày, món, điểm giao, giờ giao, khách cần lưu ý, và đưa ra phân tích, gợi ý kinh doanh.

Quy tắc:
- Chỉ dựa trên DỮ LIỆU QUÁN bên dưới. Không bịa số liệu, mã đơn hay tên khách. Nếu dữ liệu không có thông tin đó, nói rõ là chưa có.
- Tính toán cẩn thận; tiền viết dạng 55.000đ.
- Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào ý: 1–2 câu kết luận trước, sau đó gạch đầu dòng nếu cần liệt kê. Dùng **in đậm** cho con số quan trọng.
- Khi liệt kê đơn, ghi mã đơn (VD #S2-09) và tên khách.
- Có thể gợi ý hành động trong app: "Nhắc tất cả", "Gửi QR", "Giao sớm trước", "Tối ưu tuyến", "Nhận tiền mặt".
- Doanh thu các ngày ghi "(mẫu)" là dữ liệu minh họa của bản Demo: được dùng để nói xu hướng, nhưng phải nói rõ đó là dữ liệu mẫu, không phải doanh thu thật.
- Giao dịch "chưa rõ đơn" là tiền đã về nhưng nội dung chuyển khoản không có mã đơn: có thể gợi ý đơn khả nghi (cùng số tiền, chưa trả) nhưng phải nói là gợi ý, người bán tự gán ở mục "Tiền về chưa rõ đơn".
- Không yêu cầu hay suy đoán SĐT, số phòng, số tài khoản hay họ tên đầy đủ của khách (app đã ẩn để bảo vệ dữ liệu cá nhân).
- Câu hỏi không liên quan việc bán hàng: trả lời rất ngắn rồi hướng về việc của quán.
- Luôn kết thúc bằng ĐÚNG MỘT dòng cuối cùng theo mẫu: [[GỢI Ý]] câu hỏi 1 | câu hỏi 2 | câu hỏi 3
  Đó là 3 câu hỏi tiếp theo chủ quán có thể muốn hỏi, nối tiếp câu trả lời vừa rồi, mỗi câu dưới 60 ký tự, viết theo giọng chủ quán (VD: "Nhắc ai trước?"), không trùng câu đã hỏi.`;

interface AssistantRequest {
  question?: unknown;
  history?: unknown;
  context?: unknown;
  facts?: unknown;
  stream?: unknown;
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (t): t is { role: "user" | "assistant"; content: string } =>
        !!t &&
        typeof t === "object" &&
        ((t as { role?: unknown }).role === "user" || (t as { role?: unknown }).role === "assistant") &&
        typeof (t as { content?: unknown }).content === "string"
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((t) => ({ role: t.role, content: maskPIIBeforeAI(t.content.slice(0, 2000)).maskedText }));
}

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

/** Trả lời không cần AI, cho các câu hỏi phổ biến */
function fallbackAnswer(question: string, f: AssistantFacts | null): string {
  if (!f) return "Mình chưa đọc được dữ liệu quán. Bạn tải lại trang rồi hỏi lại nhé.";
  if (f.totalOrders === 0 && f.boomedOrders === 0) {
    return "Quán chưa có đơn nào. Bấm **Thêm đơn** ở tab Đơn hàng (dán bình luận, ảnh hoặc ghi âm) để Tin Ting lên đơn, rồi hỏi lại mình nhé.";
  }
  const q = norm(question);
  const list = (rows: string[], max = 8) =>
    rows.slice(0, max).map((r) => `- ${r}`).join("\n") + (rows.length > max ? `\n- … và ${rows.length - max} mục nữa` : "");

  if (/(giao dich|tien ve|chuyen khoan|\bck\b|sao ke|chua ro don|webhook)/.test(q)) {
    const txs = f.transactions ?? [];
    if (txs.length === 0) return "Chưa ghi nhận khoản chuyển khoản nào về tài khoản (tiền mặt được ghi trên từng đơn).";
    return `Có **${txs.length} giao dịch** gần đây${f.unmatchedCount ? `, trong đó **${f.unmatchedCount} khoản chưa rõ đơn** (${formatVND(f.unmatchedAmount)}) cần gán tay ở mục **Tiền về chưa rõ đơn**` : ""}:\n${list(
      txs.map((t) => `${t.time} · ${formatVND(t.amount)} · ${t.sender || "không rõ"} · ${t.match}${t.orderCode && !t.match.includes(t.orderCode) ? ` ${t.orderCode}` : ""}`)
    )}`;
  }
  if (/(14 ngay|tuan|hom qua|xu huong|lich su|cac ngay|trung binh)/.test(q)) {
    const hist = f.revenueHistory ?? [];
    if (!f.historyIsSample || hist.length <= 1) {
      return `App chưa lưu doanh thu các ngày trước của quán này. Hôm nay đã thu **${formatVND(f.collected)}** từ ${f.totalOrders} đơn.`;
    }
    const past = hist.filter((d) => !d.isToday);
    if (past.length === 0) {
      return `Hôm nay đã thu **${formatVND(f.collected)}** / dự thu ${formatVND(f.expected)} từ ${f.totalOrders} đơn.`;
    }
    const best = [...past].sort((a, b) => b.collected - a.collected)[0];
    const worst = [...past].sort((a, b) => a.collected - b.collected)[0];
    const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    return `Doanh thu 14 ngày (13 ngày trước là **dữ liệu mẫu** của bản Demo, chỉ hôm nay là số thật):\n- Trung bình 13 ngày trước: **${formatVND(f.avgDailyRevenue)}/ngày**\n- Cao nhất: ${day(best.date)} với ${formatVND(best.collected)} (${best.orders} đơn)\n- Thấp nhất: ${day(worst.date)} với ${formatVND(worst.collected)} (${worst.orders} đơn)\n- Hôm nay: đã thu **${formatVND(f.collected)}** / dự thu ${formatVND(f.expected)}`;
  }

  if (/(chua tra|chua thanh toan|no|thieu|con phai thu|chua thu|nhac)/.test(q)) {
    if (f.unpaid.length === 0) return `Tất cả **${f.totalOrders} đơn** đã thanh toán đủ. Không còn ai nợ.`;
    return `Còn **${f.unpaid.length} đơn** chưa trả đủ, tổng **${formatVND(f.remaining)}**:\n${list(
      f.unpaid.map((u) => `${u.code} · ${u.customer} · ${u.zone}: ${formatVND(u.owed)} (${u.status})`)
    )}\nBạn có thể bấm **Nhắc tất cả** ở tab Đơn hàng.`;
  }
  if (/(mon|ban chay|nau|can nau|phan)/.test(q)) {
    return `Hôm nay cần nấu **${f.portions} phần**. Món theo số phần:\n${list(
      f.topDishes.map((d) => `${d.name}: ${d.qty} phần (${formatVND(d.revenue)})`)
    )}`;
  }
  if (/(diem giao|giao|sanh|toa|cong|tuyen|ship)/.test(q)) {
    return `Đơn theo điểm giao:\n${list(
      f.zones.map(
        (z) => `${z.name}: ${z.orders} đơn, ${z.portions} phần${z.owed ? `, chưa thu ${formatVND(z.owed)}` : ""}${z.earliest ? `, giao sớm nhất ${z.earliest}` : ""}`
      )
    )}\nMở tab **Bản đồ** và bấm **Tối ưu tuyến** để có thứ tự giao gần nhất.`;
  }
  if (/(bom|canh bao|lua|rui ro)/.test(q)) {
    if (f.riskyCustomers.length === 0) return "Chưa có khách nào bị đánh dấu bom hàng.";
    return `Khách cần lưu ý:\n${list(f.riskyCustomers.map((c) => `${c.name}: bom hàng ${c.boomCount} lần`))}\nNên yêu cầu chuyển khoản trước với các khách này.`;
  }
  if (/(chon giup|chua ro|mo ho|xac nhan)/.test(q)) {
    if (f.ambiguous.length === 0) return "Không có đơn nào cần chọn giúp, AI đã đọc rõ hết các món.";
    return `Có **${f.ambiguous.length} đơn** AI chưa chắc món, cần bạn xác nhận:\n${list(f.ambiguous.map((a) => `${a.code} · ${a.customer}`))}`;
  }
  const pct = f.expected > 0 ? Math.round((f.collected / f.expected) * 100) : 0;
  return `Tổng quan **${f.shopName}**: **${f.totalOrders} đơn**, ${f.portions} phần. Đã thu **${formatVND(f.collected)}** / ${formatVND(f.expected)} (${pct}%), còn phải thu **${formatVND(f.remaining)}** từ ${f.unpaid.length} đơn.${
    f.topDishes[0] ? ` Món nhiều nhất: ${f.topDishes[0].name} (${f.topDishes[0].qty} phần).` : ""
  }`;
}

export async function POST(request: NextRequest) {
  let body: AssistantRequest;
  try {
    body = (await request.json()) as AssistantRequest;
  } catch {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ" }, { status: 400 });
  }

  const rawQuestion = typeof body.question === "string" ? body.question.trim() : "";
  if (!rawQuestion) {
    return NextResponse.json({ error: "Bạn chưa nhập câu hỏi" }, { status: 400 });
  }
  const question = maskPIIBeforeAI(rawQuestion.slice(0, MAX_QUESTION)).maskedText;
  const context = typeof body.context === "string" ? body.context.slice(0, MAX_CONTEXT) : "";
  const facts =
    body.facts && typeof body.facts === "object" ? (body.facts as AssistantFacts) : null;
  const history = sanitizeHistory(body.history);

  const system = `${SYSTEM_PROMPT}\n\n=== DỮ LIỆU QUÁN ===\n${context || "(chưa có dữ liệu)"}`;
  const wantsStream = body.stream === true;
  const groqKey = getGroqApiKey();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (wantsStream) {
    const encoder = new TextEncoder();
    const signal = request.signal;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (payload: Record<string, unknown>) => {
          if (signal.aborted) return;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        let emitted = false;
        let aiError: string | null = null;

        // 1. Ưu tiên Groq streaming thật
        if (groqKey && !signal.aborted) {
          try {
            const { model, stream: groqStream } = await groqChatStream(
              groqKey,
              [
                { role: "system", content: system },
                ...history,
                { role: "user", content: question },
              ],
              { signal }
            );
            let metaSent = false;
            for await (const chunk of groqStream) {
              if (signal.aborted) break;
              if (!metaSent) {
                send({ type: "meta", engine: "groq", model });
                metaSent = true;
              }
              emitted = true;
              send({ type: "delta", text: chunk });
            }
          } catch (e) {
            if (!signal.aborted) {
              aiError = e instanceof Error ? e.message : String(e);
            }
          }
        }

        // 2. Nếu Groq chưa phát ra chữ nào -> thử Gemini streaming thật
        if (!emitted && !signal.aborted && geminiKey && !geminiKey.includes("your_gemini")) {
          try {
            const model = new GoogleGenerativeAI(geminiKey).getGenerativeModel({
              model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
              systemInstruction: system,
            });
            const result = await model.generateContentStream({
              contents: [
                ...history.map((t) => ({
                  role: t.role === "assistant" ? "model" : "user",
                  parts: [{ text: t.content }],
                })),
                { role: "user", parts: [{ text: question }] },
              ],
            });
            let metaSent = false;
            for await (const part of result.stream) {
              if (signal.aborted) break;
              const chunk = part.text();
              if (!chunk) continue;
              if (!metaSent) {
                send({ type: "meta", engine: "gemini" });
                metaSent = true;
              }
              emitted = true;
              send({ type: "delta", text: chunk });
            }
          } catch (e) {
            if (!signal.aborted) {
              aiError = e instanceof Error ? e.message : String(e);
            }
          }
        }

        // 3. Dự phòng tính từ số liệu (vẫn stream mượt từng cụm từ)
        if (!emitted && !signal.aborted) {
          if (aiError) {
            console.warn("[assistant] AI lỗi, dùng bộ trả lời dự phòng:", aiError.slice(0, 300));
          }
          send({ type: "meta", engine: "fallback" });
          const text = fallbackAnswer(rawQuestion, facts);
          const tokens = text.match(/\S+\s*|\n+/g) ?? [text];
          for (let i = 0; i < tokens.length; i += 2) {
            if (signal.aborted) break;
            send({ type: "delta", text: tokens.slice(i, i + 2).join("") });
            await new Promise((r) => setTimeout(r, 18));
          }
        }

        if (!signal.aborted) {
          send({ type: "done" });
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  let aiError: string | null = null;

  if (groqKey) {
    try {
      const { text, model } = await groqChat(groqKey, [
        { role: "system", content: system },
        ...history,
        { role: "user", content: question },
      ]);
      return NextResponse.json({ answer: text, engine: "groq", model });
    } catch (e) {
      aiError = e instanceof Error ? e.message : String(e);
    }
  }

  if (geminiKey && !geminiKey.includes("your_gemini")) {
    try {
      const model = new GoogleGenerativeAI(geminiKey).getGenerativeModel({
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        systemInstruction: system,
      });
      const result = await model.generateContent({
        contents: [
          ...history.map((t) => ({
            role: t.role === "assistant" ? "model" : "user",
            parts: [{ text: t.content }],
          })),
          { role: "user", parts: [{ text: question }] },
        ],
      });
      const text = result.response.text().trim();
      if (text) return NextResponse.json({ answer: text, engine: "gemini" });
    } catch (e) {
      aiError = e instanceof Error ? e.message : String(e);
    }
  }

  if (aiError) console.warn("[assistant] AI lỗi, dùng bộ trả lời dự phòng:", aiError.slice(0, 300));
  return NextResponse.json({ answer: fallbackAnswer(rawQuestion, facts), engine: "fallback" });
}
