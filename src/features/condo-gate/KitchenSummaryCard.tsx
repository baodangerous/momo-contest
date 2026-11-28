"use client";

import React from "react";
import { AlertTriangle, BellRing, CheckCircle2, ChefHat, Clock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CountUpNumber } from "@/components/ui/CountUpNumber";
import { aggregateKitchenItems, formatVND } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface KitchenSummaryCardProps {
  orders: Order[];
  onOpenBulkReminder?: () => void;
}

export function KitchenSummaryCard({
  orders: allOrders,
  onOpenBulkReminder,
}: KitchenSummaryCardProps) {
  // Đơn khách bom không tính vào món cần nấu và tiền dự thu
  const orders = allOrders.filter((o) => o.status !== "BOOMED");
  const dishes = aggregateKitchenItems(orders);
  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + o.paidAmount, 0);
  const cashRevenue = orders.reduce((s, o) => s + (o.cashAmount ?? 0), 0);
  const paidCount = orders.filter(
    (o) =>
      o.status === "PAID" ||
      o.status === "OVERPAID" ||
      o.status === "DELIVERED"
  ).length;
  const pendingOrders = orders.filter((o) => o.status === "PENDING");
  const shortfallOrders = orders.filter((o) => o.status === "PARTIAL");
  const shortfallTotal = shortfallOrders.reduce(
    (sum, o) => sum + Math.max(0, o.totalAmount - o.paidAmount),
    0
  );
  const pct =
    totalRevenue > 0
      ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100))
      : 0;

  return (
    <div className="h-full flex flex-col justify-between rounded-3xl bg-white border border-pink-100 shadow-xs overflow-hidden">
      {/* Dark Magenta Dashboard KPI Strip */}
      <div
        className="p-5 text-white"
        style={{
          background:
            "linear-gradient(135deg, #3B0322 0%, #7A0047 52%, #C90D6E 100%)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-pink-200">
              Doanh thu đã khớp
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
              <CountUpNumber value={paidRevenue} />
              <span className="rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2.5 py-0.5 text-xs font-extrabold text-emerald-200">
                {pct}%
              </span>
            </div>
            <div className="mt-0.5 text-xs text-pink-100/85">
              Dự thu <CountUpNumber value={totalRevenue} /> · {paidCount}/
              {orders.length} đơn đã thu đủ
              {cashRevenue > 0 && (
                <>
                  {" "}
                  · Tiền mặt <CountUpNumber value={cashRevenue} />
                </>
              )}
            </div>
          </div>

          {pendingOrders.length + shortfallOrders.length > 0 && onOpenBulkReminder && (
            <Button
              variant="outline"
              size="sm"
              className="!bg-white !text-[#7A0047] !border-white hover:!bg-pink-50 font-extrabold shadow-sm"
              icon={<BellRing className="h-3.5 w-3.5 text-[#A50064]" />}
              onClick={onOpenBulkReminder}
            >
              Nhắc tất cả ({pendingOrders.length + shortfallOrders.length})
            </Button>
          )}
        </div>

        {/* Separated Status Counters: Chưa trả | Thiếu tiền | Đã trả */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <div
            className={`rounded-2xl px-3 py-2 ${
              pendingOrders.length > 0
                ? "bg-rose-500/35 border border-rose-300/45 text-white"
                : "bg-white/10 text-white/75"
            }`}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-rose-100">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              Chưa trả
            </div>
            <div className="mt-0.5 text-base font-black">{pendingOrders.length} đơn</div>
          </div>

          <div
            className={`rounded-2xl px-3 py-2 ${
              shortfallOrders.length > 0
                ? "bg-[#EF4444] text-white shadow-sm ring-1 ring-red-200/70"
                : "bg-white/10 text-white/75"
            }`}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Thiếu tiền
            </div>
            <div className="mt-0.5 text-base font-black">
              {shortfallOrders.length > 0
                ? `${shortfallOrders.length} (${formatVND(shortfallTotal)})`
                : "0 đơn"}
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-500/25 border border-emerald-300/35 px-3 py-2 text-emerald-100">
            <div className="flex items-center gap-1 text-[11px] font-bold">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              Đã khớp
            </div>
            <div className="mt-0.5 text-base font-black text-white">{paidCount} đơn</div>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#5CA9FB] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Separated Dishes vs Per-Dish Notes */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
            <ChefHat className="h-3.5 w-3.5 text-[#A50064]" />
            Danh sách món cần nấu (kèm ghi chú riêng)
          </div>
        </div>

        {dishes.length === 0 ? (
          <p className="text-xs text-[#6B7280]">Chưa có món nào.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {dishes.map((d) => (
              <div
                key={`dish-${d.label}-${d.unit ?? ""}`}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <span className="font-black text-[#A50064]">
                  {d.count}
                  {d.unit ? ` ${d.unit}` : ""}
                </span>
                <span className="font-bold text-[#1A0512]">{d.label}</span>

                {d.notes.length > 0 && (
                  <span className="inline-flex flex-wrap gap-1">
                    {d.notes.map((n) => (
                      <span
                        key={n.note}
                        className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]"
                      >
                        {n.count} {n.note.toLowerCase()}
                      </span>
                    ))}
                  </span>
                )}

                {Boolean(d.uncertainCount && d.uncertainCount > 0) && (
                  <span className="rounded-md bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                    {d.uncertainCount} cần hỏi lại
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
