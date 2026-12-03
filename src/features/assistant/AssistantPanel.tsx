"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, ShieldCheck, Sparkles, Square, X } from "lucide-react";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";
import { buildAssistantContext } from "@/lib/assistant-context";
import type { CustomerFlag, Order, PaymentTransaction } from "@/types/khop";

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: "groq" | "gemini" | "fallback" | "error";
  streaming?: boolean;
  /** 3 câu hỏi gợi ý tiếp theo, hiện dưới câu trả lời cuối */
  followUps?: string[];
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
  /** Điều khiển trạng thái mở từ thanh điều hướng trên cùng */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Ẩn nút nổi góc dưới phải khi đã đặt nút mở ở thanh điều hướng */
  hideFloatingTrigger?: boolean;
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

const FOLLOW_UP_MARKER = "[[GỢI Ý]]";

/** Tách phần trả lời và dòng gợi ý "[[GỢI Ý]] a | b | c" ở cuối câu trả lời của AI */
function splitFollowUps(raw: string): { text: string; followUps: string[] } {
  const idx = raw.indexOf(FOLLOW_UP_MARKER);
  if (idx === -1) {
    // Đang stream dở một phần marker ("[[G…") thì tạm ẩn đi
    return { text: raw.replace(/\[\[[^\]\n]{0,8}$/, "").trimEnd(), followUps: [] };
  }
  const followUps = raw
    .slice(idx + FOLLOW_UP_MARKER.length)
    .split(/\||\n/)
    .map((q) => q.replace(/^[\s\-•*\d.)]+/, "").replace(/["“”]/g, "").trim())
    .filter((q) => q.length > 2 && q.length <= 90)
    .slice(0, 3);
  return { text: raw.slice(0, idx).trimEnd(), followUps };
}

/** Gợi ý dự phòng khi AI không gửi kèm (trả lời nhanh từ số liệu, hoặc AI quên) */
function fallbackFollowUps(asked: string[]): string[] {
  const seen = new Set(asked.map((q) => q.trim().toLowerCase()));
  return SUGGESTIONS.filter((s) => !seen.has(s.toLowerCase())).slice(0, 3);
}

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
  open: controlledOpen,
  onOpenChange,
  hideFloatingTrigger = false,
}: AssistantPanelProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEscapeToClose(open, () => setOpen(false));

  // Rê chuột vào nút là mở từ từ; rê chuột ra khỏi nút + khung thì tự thu lại
  const OPEN_DELAY = 180;
  const CLOSE_DELAY = 400;
  const ANIM_MS = 560;
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimers = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    openTimerRef.current = null;
    closeTimerRef.current = null;
  };
  const handlePointerEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return; // cảm ứng: chạm để mở như bình thường
    clearTimers();
    if (!open) openTimerRef.current = setTimeout(() => setOpen(true), OPEN_DELAY);
  };
  const handlePointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimers();
    if (open) closeTimerRef.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };
  useEffect(() => clearTimers, []);

  // Giữ khung trong DOM thêm một nhịp để chạy hiệu ứng thu lại
  const [rendered, setRendered] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) {
      setRendered(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    setShown(false);
    const t = setTimeout(() => setRendered(false), ANIM_MS);
    return () => clearTimeout(t);
  }, [open]);

  // Bấm ra ngoài khung chat (điện thoại / khi đang mở bằng bấm) thì đóng lại
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const context = useMemo(
    () => buildAssistantContext({ orders, customerFlags, shopName, isDemo }),
    [orders, customerFlags, shopName, isDemo]
  );

  const isStreaming = messages.some((m) => m.streaming);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (isStreaming) {
      el.scrollTop = el.scrollHeight;
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, loading, isStreaming]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages((prev) =>
      prev.map((m) =>
        m.streaming
          ? {
              ...m,
              streaming: false,
              content: m.content || "Đã dừng phản hồi.",
            }
          : m
      )
    );
    setLoading(false);
  };

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    const history = messages
      .filter((m) => m.engine !== "error" && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));
    const assistantId = `a-${Date.now() + 1}`;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: q }]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const transactions = (await fetchLatestTransactions(apiMode)) ?? fallbackTransactions;
      if (controller.signal.aborted) return;
      const ctx = buildAssistantContext({ orders, customerFlags, shopName, isDemo, transactions });
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          history,
          context: ctx.text,
          facts: ctx.facts,
          stream: true,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (res.ok && res.body && contentType.includes("text/event-stream")) {
        // Tạo bong bóng trả lời ngay khi bắt đầu nhận stream
        setMessages((prev) => [
          ...prev,
          { id: assistantId, role: "assistant", content: "", streaming: true },
        ]);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const askedSoFar = [...history.filter((h) => h.role === "user").map((h) => h.content), q];
        const finalize = (m: AssistantMessage): AssistantMessage => {
          const { text, followUps } = splitFollowUps(m.content);
          return {
            ...m,
            streaming: false,
            content: text,
            followUps: text ? (followUps.length === 3 ? followUps : fallbackFollowUps(askedSoFar)) : [],
          };
        };

        const patchAssistant = (updater: (m: AssistantMessage) => AssistantMessage) => {
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? updater(m) : m)));
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let sep = buffer.indexOf("\n\n");
            while (sep !== -1) {
              const rawEvent = buffer.slice(0, sep);
              buffer = buffer.slice(sep + 2);
              for (const rawLine of rawEvent.split("\n")) {
                const line = rawLine.trim();
                if (!line.startsWith("data:")) continue;
                const payload = line.slice(5).trim();
                if (!payload) continue;
                try {
                  const evt = JSON.parse(payload) as {
                    type?: string;
                    text?: string;
                    engine?: AssistantMessage["engine"];
                  };
                  if (evt.type === "meta" && evt.engine) {
                    patchAssistant((m) => ({ ...m, engine: evt.engine }));
                  } else if (evt.type === "delta" && typeof evt.text === "string") {
                    patchAssistant((m) => ({ ...m, content: m.content + evt.text }));
                  } else if (evt.type === "done") {
                    patchAssistant(finalize);
                  }
                } catch {
                  // Bỏ qua sự kiện không hợp lệ
                }
              }
              sep = buffer.indexOf("\n\n");
            }
          }
        } finally {
          reader.releaseLock();
          patchAssistant((m) => {
            const done = m.streaming ? finalize(m) : m;
            return { ...done, content: done.content || "Mình chưa trả lời được, bạn thử lại nhé." };
          });
        }
        return;
      }

      // Dự phòng nếu server trả JSON thường
      const data = await res.json().catch(() => ({}));
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: res.ok && data.answer ? splitFollowUps(data.answer).text : data.error || "Mình chưa trả lời được, bạn thử lại nhé.",
          engine: res.ok ? data.engine : "error",
          followUps:
            res.ok && data.answer
              ? (() => {
                  const f = splitFollowUps(data.answer).followUps;
                  return f.length === 3 ? f : fallbackFollowUps([...history.filter((h) => h.role === "user").map((h) => h.content), q]);
                })()
              : [],
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m))
        );
        return;
      }
      setMessages((prev) => {
        const hasPlaceholder = prev.some((m) => m.id === assistantId);
        if (hasPlaceholder) {
          return prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  streaming: false,
                  content: m.content || "Mất kết nối mạng, bạn thử lại sau ít giây nhé.",
                  engine: m.content ? m.engine : "error",
                }
              : m
          );
        }
        return [
          ...prev,
          {
            id: assistantId,
            role: "assistant",
            content: "Mất kết nối mạng, bạn thử lại sau ít giây nhé.",
            engine: "error",
          },
        ];
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
    }
  };

  return (
    <>
      {(!hideFloatingTrigger || open) && (
        // "Island": một khối duy nhất giãn ra thành khung chat và co lại thành viên thuốc
        <div
          ref={panelRef}
          role={open ? "dialog" : undefined}
          aria-label="Trợ lý Tin Ting"
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          className={`fixed z-50 overflow-hidden transition-[width,height,border-radius,bottom,right,background-color,box-shadow,border-color] duration-[560ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:right-auto md:left-1/2 md:-translate-x-1/2 ${
            open
              ? "bottom-2 right-2 h-[78vh] w-[calc(100vw-16px)] rounded-[28px] border border-[#F1E4EB] bg-white shadow-[0_24px_60px_-16px_rgba(31,10,22,0.32)] md:bottom-5 md:h-[min(600px,calc(100dvh-120px))] md:w-[440px]"
              : "bottom-24 right-3 h-12 w-12 rounded-[24px] border border-transparent bg-[#A50064] shadow-lg shadow-pink-900/30 hover:bg-[#8A0054] md:bottom-5 md:w-[172px]"
          }`}
        >
          {/* Dạng thu gọn: viên thuốc "Hỏi Tin Ting" */}
          <button
            type="button"
            onClick={() => {
              clearTimers();
              setOpen(true);
            }}
            tabIndex={open ? -1 : 0}
            aria-hidden={open}
            aria-label="Mở Trợ lý Tin Ting"
            className={`absolute inset-0 flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap text-white transition-opacity cursor-pointer ${
              open ? "pointer-events-none opacity-0 duration-150" : "opacity-100 duration-300 delay-200"
            }`}
          >
            <Sparkles className="h-5 w-5 md:h-4 md:w-4" />
            <span className="hidden md:inline">Hỏi Tin Ting</span>
          </button>

          {/* Dạng mở rộng: nội dung khung chat có kích thước cố định, island chỉ "mở màn" dần ra */}
          {rendered && (
            <div
              className={`absolute bottom-0 right-0 flex h-[78vh] w-[calc(100vw-18px)] flex-col transition-opacity md:right-auto md:left-1/2 md:h-[min(600px,calc(100dvh-120px))] md:w-[438px] md:-translate-x-1/2 ${
                shown ? "opacity-100 duration-300 delay-150" : "pointer-events-none opacity-0 duration-150"
              }`}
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
                      onClick={() => {
                        abortRef.current?.abort();
                        abortRef.current = null;
                        setLoading(false);
                        setMessages([]);
                      }}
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
                        {m.content ? (
                          <RichText text={m.streaming ? splitFollowUps(m.content).text : m.content} />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#6B7280]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A50064]" />
                            Đang viết…
                          </span>
                        )}
                        {m.streaming && m.content && (
                          <span
                            aria-hidden="true"
                            className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse rounded-full bg-[#A50064]"
                          />
                        )}
                      </div>
                      {m.engine && !m.streaming && (
                        <span className="pl-1 text-[10.5px] text-[#9CA3AF]">{ENGINE_LABEL[m.engine]}</span>
                      )}
                      {/* 3 câu hỏi gợi ý tiếp theo: chỉ dưới câu trả lời mới nhất */}
                      {!m.streaming &&
                        !loading &&
                        m.id === messages[messages.length - 1]?.id &&
                        (m.followUps?.length ?? 0) > 0 && (
                          <div className="mt-1 flex w-full flex-col items-start gap-1.5">
                            <span className="pl-1 text-[11px] font-semibold text-[#5B4352]">Hỏi tiếp</span>
                            {m.followUps!.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => ask(f)}
                                className="tt-followup max-w-[92%] rounded-2xl border border-pink-200 bg-white px-3 py-2 text-left text-xs font-semibold text-[#A50064] transition hover:border-[#A50064] hover:bg-[#FDF2F8] cursor-pointer"
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  )
                )}

                {loading && !isStreaming && (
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
                  {loading ? (
                    <button
                      type="button"
                      onClick={stopStreaming}
                      aria-label="Dừng trả lời"
                      title="Dừng trả lời"
                      className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl bg-[#1F0A16] text-white transition hover:bg-[#3B172B] cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Gửi câu hỏi"
                      className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl bg-[#A50064] text-white transition hover:bg-[#8C0055] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1 pl-1 text-[10.5px] text-[#9CA3AF]">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  Không gửi SĐT, số phòng của khách cho AI.
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </>
  );
}
