"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, BellRing, Check, CheckCircle2, ChefHat, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CountUpNumber } from "@/components/ui/CountUpNumber";
import { buildPrepList, formatVND } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface KitchenSummaryCardProps {
  orders: Order[];
  onOpenBulkReminder?: () => void;
}

const VISIBLE_DISHES = 8;
const VISIBLE_ZONES = 6;

export function KitchenSummaryCard({
  orders: allOrders,
  onOpenBulkReminder,
}: KitchenSummaryCardProps) {
  // Đơn khách bom không tính vào món cần nấu và tiền dự thu
  const orders = allOrders.filter((o) => o.status !== "BOOMED");
  const { dishes, zones } = useMemo(() => buildPrepList(orders), [orders]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [showAllDishes, setShowAllDishes] = useState(false);

  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + Math.min(o.paidAmount, o.totalAmount), 0);
  const cashRevenue = orders.reduce((s, o) => s + (o.cashAmount ?? 0), 0);
  const paidCount = orders.filter(
    (o) => o.status === "PAID" || o.status === "OVERPAID" || o.status === "DELIVERED"
  ).length;
  const pendingCount = orders.filter((o) => o.status === "PENDING").length;
  const shortfallOrders = orders.filter((o) => o.status === "PARTIAL");
  const shortfallTotal = shortfallOrders.reduce(
    (sum, o) => sum + Math.max(0, o.totalAmount - o.paidAmount),
    0
  );
  const owingCount = pendingCount + shortfallOrders.length;
  const pct = totalRevenue > 0 ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100)) : 0;

  const totalQty = dishes.reduce((s, d) => s + d.qty, 0);
  const maxQty = dishes[0]?.qty ?? 1;
  const doneCount = dishes.filter((d) => done.has(d.key)).length;
  const shownDishes = showAllDishes ? dishes : dishes.slice(0, VISIBLE_DISHES);

  const toggleDone = (key: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="overflow-hidden rounded-3xl border border-pink-100/90 bg-white shadow-[0_8px_28px_-14px_rgba(165,0,100,0.14)]">
      {/* Doanh thu */}
      <div
        className="px-5 pb-4 pt-5 text-white"
        style={{ background: "linear-gradient(135deg, #3B0322 0%, #7A0047 50%, #C90D6E 100%)" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-pink-200">Đã thu</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight">
                <CountUpNumber value={paidRevenue} />
              </span>
              <span className="text-sm font-semibold text-pink-200/90">
                / <CountUpNumber value={totalRevenue} />
              </span>
            </div>
          </div>
          {owingCount > 0 && onOpenBulkReminder && (
            <Button
              variant="outline"
              size="sm"
              className="!border-white !bg-white font-extrabold !text-[#7A0047] shadow-sm hover:!bg-pink-50"
              icon={<BellRing className="h-3.5 w-3.5 text-[#A50064]" />}
              onClick={onOpenBulkReminder}
            >
              Nhắc tất cả ({owingCount})
            </Button>
          )}
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tỉ lệ đã thu"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#5CA9FB] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <div
            className={`rounded-xl px-3 py-1.5 ${
              pendingCount > 0 ? "bg-rose-500/35 text-white" : "bg-white/10 text-white/70"
            }`}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-rose-100">
              <Clock className="h-3.5 w-3.5" /> Chưa trả
            </div>
            <div className="text-base font-black">{pendingCount}</div>
          </div>
          <div
            className={`rounded-xl px-3 py-1.5 ${
              shortfallOrders.length > 0 ? "bg-[#EF4444] text-white shadow-sm" : "bg-white/10 text-white/70"
            }`}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold">
              <AlertTriangle className="h-3.5 w-3.5" /> Thiếu tiền
            </div>
            <div className="text-base font-black">
              {shortfallOrders.length}
              {shortfallTotal > 0 && (
                <span className="ml-1 text-[11px] font-bold opacity-90">−{formatVND(shortfallTotal)}</span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-400/20 px-3 py-1.5 text-emerald-100">
            <div className="flex items-center gap-1 text-[11px] font-bold">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Đã khớp
            </div>
            <div className="text-base font-black text-white">
              {paidCount}
              {cashRevenue > 0 && (
                <span className="ml-1 text-[11px] font-bold text-emerald-100/90">
                  · tiền mặt <CountUpNumber value={cashRevenue} />
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cần nấu + theo điểm giao */}
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1A0512]">
              <ChefHat className="h-4 w-4 text-[#A50064]" />
              Cần nấu
              <span className="font-semibold text-[#9CA3AF]">
                {dishes.length} món · {Number(totalQty.toFixed(2))} phần
              </span>
            </h3>
            {doneCount > 0 && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#059669]">
                Xong {doneCount}/{dishes.length}
              </span>
            )}
          </div>

          {dishes.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#9CA3AF]">Chưa có món</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {shownDishes.map((d) => {
                const isDone = done.has(d.key);
                return (
                  <li key={d.key}>
                    <button
                      type="button"
                      onClick={() => toggleDone(d.key)}
                      aria-pressed={isDone}
                      className={`flex w-full items-center gap-3 rounded-xl px-1.5 py-2.5 text-left transition cursor-pointer hover:bg-pink-50/50 ${
                        isDone ? "opacity-45" : ""
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          isDone ? "border-[#10B981] bg-[#10B981] text-white" : "border-slate-300"
                        }`}
                      >
                        {isDone && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>

                      <span className="w-14 shrink-0 text-right leading-none">
                        <span className="block text-2xl font-black text-[#A50064]">{d.qty}</span>
                        <span className="text-[11px] font-semibold text-[#9CA3AF]">{d.unit ?? "phần"}</span>
                      </span>

                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-bold text-[#1A0512] ${
                            isDone ? "line-through" : ""
                          }`}
                        >
                          {d.name}
                        </span>
                        {(d.notes.length > 0 || d.unsureQty > 0) && (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {d.notes.map((n) => (
                              <span
                                key={n.label}
                                className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800"
                              >
                                {n.qty > 1 ? `${n.qty} ` : ""}
                                {n.label}
                              </span>
                            ))}
                            {d.unsureQty > 0 && (
                              <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold text-orange-700">
                                {d.unsureQty} chưa rõ
                              </span>
                            )}
                          </span>
                        )}
                      </span>

                      <span className="hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-slate-100 sm:block" aria-hidden>
                        <span
                          className="block h-full rounded-full bg-[#A50064]/70"
                          style={{ width: `${Math.max(6, (d.qty / maxQty) * 100)}%` }}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {dishes.length > VISIBLE_DISHES && (
            <button
              type="button"
              onClick={() => setShowAllDishes((v) => !v)}
              className="mt-2 text-xs font-bold text-[#A50064] hover:underline cursor-pointer"
            >
              {showAllDishes ? "Thu gọn" : `+${dishes.length - VISIBLE_DISHES} món khác`}
            </button>
          )}
        </section>

        <section className="border-t border-slate-100 bg-slate-50/60 p-4 sm:p-5 lg:border-l lg:border-t-0">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#1A0512]">
            <MapPin className="h-4 w-4 text-[#A50064]" />
            Theo điểm giao
          </h3>
          {zones.length === 0 ? (
            <p className="text-sm text-[#9CA3AF]">—</p>
          ) : (
            <ul className="space-y-1.5">
              {zones.slice(0, VISIBLE_ZONES).map((z) => (
                <li
                  key={z.zone}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-2xs"
                >
                  <span className="truncate font-semibold text-[#1A0512]">{z.zone}</span>
                  <span className="shrink-0 text-xs text-[#6B7280]">
                    <b className="text-[#1A0512]">{z.orders}</b> đơn · {z.qty} phần
                  </span>
                </li>
              ))}
              {zones.length > VISIBLE_ZONES && (
                <li className="px-3 text-xs text-[#9CA3AF]">+{zones.length - VISIBLE_ZONES} điểm khác</li>
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
