"use client";

import React, { useMemo, useState } from "react";
import { BellRing, Check, ChefHat, ChevronDown, MapPin } from "lucide-react";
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
  const [prepOpen, setPrepOpen] = useState(false);
  const [showAllDishes, setShowAllDishes] = useState(false);

  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + Math.min(o.paidAmount, o.totalAmount), 0);
  const remainingRevenue = Math.max(0, totalRevenue - paidRevenue);
  const pendingCount = orders.filter((o) => o.status === "PENDING").length;
  const shortfallCount = orders.filter((o) => o.status === "PARTIAL").length;
  const overpaidCount = orders.filter((o) => o.status === "OVERPAID").length;
  const checkCount = shortfallCount + overpaidCount;
  const deliveredCount = orders.filter((o) => o.status === "DELIVERED").length;
  const paidCount = orders.filter(
    (o) => o.status === "PAID" || o.status === "OVERPAID" || o.status === "DELIVERED"
  ).length;
  const owingCount = pendingCount + shortfallCount;
  const pct = totalRevenue > 0 ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100)) : 0;

  const totalQty = dishes.reduce((s, d) => s + d.qty, 0);
  const maxQty = dishes[0]?.qty ?? 1;
  const doneCount = dishes.filter((d) => done.has(d.key)).length;
  const remainingDishes = Math.max(0, dishes.length - doneCount);
  const allCooked = dishes.length > 0 && remainingDishes === 0;
  const shownDishes = showAllDishes ? dishes : dishes.slice(0, VISIBLE_DISHES);

  const toggleDone = (key: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section
      aria-label="Tóm tắt hôm nay"
      className="overflow-hidden rounded-3xl border border-[#F3DCE8] bg-white shadow-[0_1px_2px_rgba(31,10,22,0.04),0_14px_36px_-22px_rgba(165,0,100,0.22)]"
    >
      {/* Phần trên: Tổng thu & 4 ô KPI (nền chuyển màu hồng phớt sáng duy nhất) */}
      <div className="bg-revenue-pink-soft p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
          {/* Cột trái: Tổng thu + thanh tiến độ + nhắc thanh toán */}
          <div className="flex-1 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[15px] font-medium text-[#5B4352]">
                Hôm nay bạn đã thu
              </span>
              {owingCount > 0 && onOpenBulkReminder && (
                <Button
                  variant="outline"
                  size="sm"
                  className="!border-pink-200 !bg-white font-bold !text-[#A50064] shadow-2xs hover:!bg-[#FDF2F8]"
                  icon={<BellRing className="h-3.5 w-3.5 text-[#A50064]" />}
                  onClick={onOpenBulkReminder}
                >
                  Nhắc tất cả ({owingCount})
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-4xl font-extrabold tracking-[-0.03em] text-[#1F0A16] tabular-nums sm:text-[44px] sm:leading-none">
                <CountUpNumber value={paidRevenue} />
              </span>
              <span className="text-[15px] font-medium text-[#5B4352] tabular-nums">
                / <CountUpNumber value={totalRevenue} />
              </span>
            </div>

            <div
              className="h-3 w-full overflow-hidden rounded-full bg-white/85 ring-1 ring-pink-100/80"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Đã thu ${pct}%`}
            >
              <div
                className="h-full rounded-full bg-[#A50064] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>

            <p className="text-sm text-[#5B4352]">
              {remainingRevenue > 0 ? (
                <>
                  Còn <b className="font-bold text-[#BE123C]">{formatVND(remainingRevenue)}</b> từ{" "}
                  {owingCount} đơn · tiền về sẽ tự khớp vào đơn
                </>
              ) : (
                <>
                  Đã thu đủ toàn bộ{" "}
                  <b className="font-bold text-[#047857]">{orders.length} đơn</b> hôm nay
                </>
              )}
            </p>
          </div>

          {/* Cột phải: 4 ô KPI 2×2 đúng bảng màu Hướng B Canvas */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[290px] lg:shrink-0 lg:grid-cols-2">
            <div className="flex flex-col gap-0.5 rounded-2xl bg-white/90 px-4 py-3.5 ring-1 ring-pink-100/70">
              <span className="text-2xl font-extrabold text-[#1F0A16] tabular-nums">
                {orders.length}
              </span>
              <span className="text-[13px] font-medium text-[#5B4352]">Đơn hôm nay</span>
            </div>

            <div className="flex flex-col gap-0.5 rounded-2xl bg-[#FFE4E6] px-4 py-3.5">
              <span className="text-2xl font-extrabold text-[#9F1239] tabular-nums">
                {pendingCount}
              </span>
              <span className="text-[13px] font-medium text-[#9F1239]">Chưa trả</span>
            </div>

            <div className="flex flex-col gap-0.5 rounded-2xl bg-[#FEF3C7] px-4 py-3.5">
              <span className="text-2xl font-extrabold text-[#92400E] tabular-nums">
                {checkCount}
              </span>
              <span className="text-[13px] font-medium text-[#92400E]">Thiếu / dư</span>
            </div>

            <div className="flex flex-col gap-0.5 rounded-2xl bg-[#D1FAE5] px-4 py-3.5">
              <span className="text-2xl font-extrabold text-[#065F46] tabular-nums">
                {deliveredCount > 0 ? deliveredCount : paidCount}
              </span>
              <span className="text-[13px] font-medium text-[#065F46]">
                {deliveredCount > 0 ? "Đã giao" : "Đã trả"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Phần chân nối liền: Danh sách cần nấu nổi bật kèm badge thông báo số món chưa nấu */}
      {dishes.length > 0 && (
        <div
          className={`border-t transition-colors ${
            allCooked
              ? "border-emerald-200/80 bg-[#ECFDF5]/80"
              : "border-orange-200/80 bg-gradient-to-r from-[#FFF7ED] via-[#FFFBEB] to-[#FFFFFF]"
          }`}
        >
          <button
            type="button"
            onClick={() => setPrepOpen((v) => !v)}
            aria-expanded={prepOpen}
            className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-left transition hover:brightness-[0.985] cursor-pointer"
          >
            <span className="flex flex-wrap items-center gap-3 text-sm font-extrabold text-[#1F0A16]">
              {/* Icon Bếp nổi bật + chấm thông báo số món chưa nấu */}
              <span
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                  allCooked ? "bg-[#059669]" : "bg-[#EA580C]"
                }`}
              >
                <ChefHat className="h-4.5 w-4.5" />
                {remainingDishes > 0 && (
                  <span
                    aria-label={`Còn ${remainingDishes} món chưa nấu`}
                    className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#BE123C] px-1 text-[10.5px] font-extrabold text-white ring-2 ring-[#FFF7ED]"
                  >
                    {remainingDishes}
                  </span>
                )}
              </span>

              <span className="flex flex-wrap items-center gap-2">
                <span className={allCooked ? "text-[#065F46]" : "text-[#9A3412]"}>
                  Danh sách cần nấu
                </span>

                {allCooked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    Đã nấu xong {dishes.length}/{dishes.length} món
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEDD5] px-2.5 py-0.5 text-xs font-extrabold text-[#C2410C] ring-1 ring-orange-200/80">
                    <span className="h-2 w-2 rounded-full bg-[#EA580C] animate-pulse" />
                    Còn {remainingDishes} món chưa nấu
                  </span>
                )}

                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-[#5B4352] ring-1 ring-black/5">
                  {Number(totalQty.toFixed(2))} phần
                </span>
              </span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-2xs transition ${
                allCooked
                  ? "border-emerald-200 bg-white text-[#047857]"
                  : "border-orange-200 bg-white text-[#C2410C] hover:bg-orange-50"
              }`}
            >
              {prepOpen ? "Thu gọn" : "Mở bếp"}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${prepOpen ? "rotate-180" : ""}`}
              />
            </span>
          </button>

          {prepOpen && (
            <div className="grid gap-0 border-t border-[#F6EEF2] bg-white lg:grid-cols-[minmax(0,1fr)_280px]">
              <section className="p-4 sm:p-5">
                <ul className="divide-y divide-[#F6EEF2]">
                  {shownDishes.map((d) => {
                    const isDone = done.has(d.key);
                    return (
                      <li key={d.key}>
                        <button
                          type="button"
                          onClick={() => toggleDone(d.key)}
                          aria-pressed={isDone}
                          className={`flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition cursor-pointer hover:bg-[#FBF7F9] ${
                            isDone ? "opacity-45" : ""
                          }`}
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              isDone
                                ? "border-[#059669] bg-[#059669] text-white"
                                : "border-[#D8C5D0]"
                            }`}
                          >
                            {isDone && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>

                          <span className="w-14 shrink-0 text-right leading-none">
                            <span className="block text-2xl font-extrabold text-[#A50064]">
                              {d.qty}
                            </span>
                            <span className="text-[11px] font-semibold text-[#8E7583]">
                              {d.unit ?? "phần"}
                            </span>
                          </span>

                          <span className="min-w-0 flex-1">
                            <span
                              className={`block truncate text-sm font-bold text-[#1F0A16] ${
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
                                    className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]"
                                  >
                                    {n.qty > 1 ? `${n.qty} ` : ""}
                                    {n.label}
                                  </span>
                                ))}
                                {d.unsureQty > 0 && (
                                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                                    {d.unsureQty} chưa rõ
                                  </span>
                                )}
                              </span>
                            )}
                          </span>

                          <span
                            className="hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-[#F6EEF2] sm:block"
                            aria-hidden
                          >
                            <span
                              className="block h-full rounded-full bg-[#A50064]/75"
                              style={{ width: `${Math.max(6, (d.qty / maxQty) * 100)}%` }}
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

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

              <section className="border-t border-[#F6EEF2] bg-[#FBF7F9]/70 p-4 sm:p-5 lg:border-l lg:border-t-0">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#1F0A16]">
                  <MapPin className="h-4 w-4 text-[#A50064]" />
                  Theo điểm giao
                </h3>
                <ul className="space-y-1.5">
                  {zones.slice(0, VISIBLE_ZONES).map((z) => (
                    <li
                      key={z.zone}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2 text-sm shadow-2xs"
                    >
                      <span className="truncate font-semibold text-[#1F0A16]">{z.zone}</span>
                      <span className="shrink-0 text-xs text-[#5B4352]">
                        <b className="text-[#1F0A16]">{z.orders}</b> đơn · {z.qty} phần
                      </span>
                    </li>
                  ))}
                  {zones.length > VISIBLE_ZONES && (
                    <li className="px-3 text-xs text-[#8E7583]">
                      +{zones.length - VISIBLE_ZONES} điểm khác
                    </li>
                  )}
                </ul>
              </section>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
