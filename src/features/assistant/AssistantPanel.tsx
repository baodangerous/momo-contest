"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";
import { buildAssistantContext } from "@/lib/assistant-context";
import type { CustomerFlag, Order, PaymentTransaction } from "@/types/khop";

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: "groq" | "gemini" | "fallback" | "error";
}

interface AssistantPanelProps {
  orders: Order[];
  customerFlags: CustomerFlag[];
  shopName: string;
  isDemo: boolean;
  /** "live" | "demo": để lấy đúng giao dịch của tài khoản hiện tại */
  apiMode: "live" | "demo";
  /** Dùng khi không tải được danh sách giao dịch mới nhất */
  fallbackTransactions?: PaymentTransaction[];
}

/** Lấy toàn bộ giao dịch tiền về mới nhất của tài khoản (có cả khoản vừa về sau khi mở trang) */
async function fetchLatestTransactions(apiMode: "live" | "demo"): Promise<PaymentTransaction[] | null> {
  try {
    const res = await fetch(`/api/orders?gate=CONDO&mode=${apiMode}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.transactions) ? (data.transactions as PaymentTransaction[]) : null;
  } catch {
    return null;
  }
}

const SUGGESTIONS = [
  "Còn ai chưa trả tiền?",
  "Hôm nay cần nấu bao nhiêu phần mỗi món?",
  "Nên giao điểm nào trước?",
  "Doanh thu 14 ngày qua thế nào?",
  "Tiền về gần đây có khoản nào chưa rõ đơn?",
  "Khách nào cần lưu ý?",
];

const ENGINE_LABEL: Record<NonNullable<AssistantMessage["engine"]>, string> = {
  groq: "AI · Groq",
  gemini: "AI · Gemini",
  fallback: "Trả lời nhanh từ số liệu (không qua AI)",
  error: "Lỗi kết nối",
};

/** Hiển thị **in đậm** và gạch đầu dòng đơn giản, không chèn HTML */
function renderInline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-[#1A0512]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function RichText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="my-1 space-y-0.5 pl-4">
          {bullets.map((b, i) => (
            <li key={i} className="list-disc marker:text-[#A50064]">
              {renderInline(b)}
            </li>
          ))}
        </ul>
      );
      bullets = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]);
      continue;
    }
    flush();
    if (!line) continue;
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    blocks.push(
      <p key={`p-${blocks.length}`} className={heading ? "mt-1 font-semibold" : "my-0.5"}>
        {renderInline(heading ? heading[1] : line)}
      </p>
    );
  }
  flush();
  return <>{blocks}</>;
}

export function AssistantPanel({
  orders,
  customerFlags,
  shopName,
  isDemo,
  apiMode,
  fallbackTransactions = [],
}: AssistantPanelProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEscapeToClose(open, () => setOpen(false));

  const context = useMemo(
    () => buildAssistantContext({ orders, customerFlags, shopName, isDemo }),
    [orders, customerFlags, shopName, isDemo]
  );

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    const history = messages
      .filter((m) => m.engine !== "error")
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: q }]);
    setInput("");
    setLoading(true);
    try {
      const transactions = (await fetchLatestTransactions(apiMode)) ?? fallbackTransactions;
      const ctx = buildAssistantContext({ orders, customerFlags, shopName, isDemo, transactions });
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, history, context: ctx.text, facts: ctx.facts }),
      });
      const data = await res.json().catch(() => ({}));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.ok && data.answer ? data.answer : data.error || "Mình chưa trả lời được, bạn thử lại nhé.",
          engine: res.ok ? data.engine : "error",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "Mất kết nối mạng, bạn thử lại sau ít giây nhé.",
          engine: "error",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 right-3 z-40 inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A50064] to-[#D81174] text-sm font-semibold text-white shadow-lg shadow-pink-900/30 ring-4 ring-white/70 transition hover:scale-[1.03] hover:shadow-xl md:bottom-5 md:right-5 md:h-auto md:w-auto md:px-4 md:py-3 md:ring-0 cursor-pointer"
          aria-label="Mở Trợ lý Tin Ting"
        >
          <Sparkles className="h-5 w-5 md:h-4 md:w-4" />
          <span className="hidden md:inline">Hỏi Tin Ting</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Trợ lý Tin Ting"
          className="fixed inset-x-2 bottom-2 z-50 flex h-[78vh] flex-col overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[85vh] sm:w-[400px]"
        >
          <header className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#4D042D] to-[#A50064] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/15">
                <Sparkles className="h-4.5 w-4.5" />
              </span>
              <div>
                <div className="text-sm font-semibold">Trợ lý Tin Ting</div>
                <div className="text-[11px] text-pink-100/90">
                  Hỏi về đơn, tiền thu, món, điểm giao… của {shopName}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Cuộc trò chuyện mới"
                  className="rounded-lg p-1.5 text-pink-100 hover:bg-white/15 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng trợ lý"
                className="rounded-lg p-1.5 text-pink-100 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#FBF7F9] px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-[#374151] shadow-2xs">
                  Chào bạn! Mình đọc được <b>{context.facts.totalOrders} đơn</b> hiện có của quán. Hỏi mình về đơn hàng, tiền về, doanh thu 14 ngày, món cần nấu, điểm giao hay xin gợi ý bán hàng nhé.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => ask(s)}
                      className="rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-medium text-[#A50064] transition hover:bg-pink-50 cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#A50064] px-3.5 py-2 text-[13px] leading-relaxed text-white">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex flex-col items-start gap-1">
                  <div
                    className={`max-w-[92%] rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                      m.engine === "error"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-slate-200 bg-white text-[#374151]"
                    }`}
                  >
                    <RichText text={m.content} />
                  </div>
                  {m.engine && (
                    <span className="pl-1 text-[10.5px] text-[#9CA3AF]">{ENGINE_LABEL[m.engine]}</span>
                  )}
                </div>
              )
            )}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-[#6B7280]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A50064]" />
                Đang xem dữ liệu quán…
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="border-t border-slate-100 bg-white px-3 pb-3 pt-2.5"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    ask(input);
                  }
                }}
                rows={1}
                maxLength={600}
                placeholder="VD: Sảnh S2 còn ai chưa trả?"
                aria-label="Câu hỏi cho Trợ lý Tin Ting"
                className="max-h-28 min-h-[42px] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] text-[#1A0512] outline-none focus:border-[#A50064] focus:bg-white focus:ring-2 focus:ring-pink-100"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                aria-label="Gửi câu hỏi"
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl bg-[#A50064] text-white transition hover:bg-[#8C0055] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-1 pl-1 text-[10.5px] text-[#9CA3AF]">
              <ShieldCheck className="h-3 w-3 text-emerald-600" />
              Không gửi SĐT, số phòng của khách cho AI.
            </div>
          </form>
        </section>
      )}
    </>
  );
}
