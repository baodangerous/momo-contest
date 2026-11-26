"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, ChefHat, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CountUpNumber } from "@/components/ui/CountUpNumber";
import { aggregateKitchenItems } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface KitchenSummaryCardProps {
  orders: Order[];
  isStorming?: boolean;
  onRunWebhookStorm?: () => void;
}

export function KitchenSummaryCard({
  orders: allOrders,
  isStorming = false,
  onRunWebhookStorm,
}: KitchenSummaryCardProps) {
  // Đơn khách bom không tính vào món cần nấu và tiền dự thu
  const orders = allOrders.filter((o) => o.status !== "BOOMED");
  const badges = aggregateKitchenItems(orders);
  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + o.paidAmount, 0);
  const cashRevenue = orders.reduce((s, o) => s + (o.cashAmount ?? 0), 0);
  const paidCount = orders.filter(
    (o) =>
      o.status === "PAID" ||
      o.status === "OVERPAID" ||
      o.status === "DELIVERED"
  ).length;
  const unpaidCount = orders.filter((o) => o.status === "PENDING").length;
  const shortfallCount = orders.filter((o) => o.status === "PARTIAL").length;
  const alertTotal = unpaidCount + shortfallCount;
  const pct =
    totalRevenue > 0
      ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100))
      : 0;

  return (
    <div className="h-full flex flex-col justify-between rounded-3xl bg-white border border-pink-100 shadow-xs overflow-hidden">
      {/* Dark Magenta Dashboard KPI Strip (Inspired by Official Prize Pool Card) */}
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
              Dự thu <CountUpNumber value={totalRevenue} /> • {paidCount}/
              {orders.length} đơn khớp
              {cashRevenue > 0 && (
                <>
                  {" "}
                  • Tiền mặt <CountUpNumber value={cashRevenue} />
                </>
              )}
            </div>
          </div>

          {unpaidCount > 0 && onRunWebhookStorm && (
            <Button
              variant="outline"
              size="sm"
              className="!bg-white !text-[#7A0047] !border-white hover:!bg-pink-50 font-extrabold shadow-sm"
              loading={isStorming}
              icon={<Zap className="h-3.5 w-3.5 text-[#A50064]" />}
              onClick={onRunWebhookStorm}
            >
              Giả lập tiền về ({Math.min(10, unpaidCount)})
            </Button>
          )}
        </div>

        {/* High-Visibility Red Alert + Green Matched Pill Counters */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div
            className={`rounded-2xl px-3 py-2 flex items-center justify-between ${
              alertTotal > 0
                ? "bg-[#EF4444]/90 text-white shadow-sm ring-1 ring-red-300/60"
                : "bg-white/10 text-white/80"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Chưa trả / Thiếu
            </span>
            <span className="text-base font-black">{alertTotal}</span>
          </div>

          <div className="rounded-2xl bg-emerald-500/25 border border-emerald-300/35 px-3 py-2 flex items-center justify-between text-emerald-100">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              Đã khớp tiền
            </span>
            <span className="text-base font-black text-white">{paidCount}</span>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#5CA9FB] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Compact Kitchen Prep Chips */}
      <div className="p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280] mb-2">
          <ChefHat className="h-3.5 w-3.5 text-[#A50064]" />
          Tổng món cần nấu
        </div>
        {badges.length === 0 ? (
          <p className="text-xs text-[#6B7280]">Chưa có món nào.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span
                key={`${b.isNote ? "n" : "d"}-${b.label}-${b.unit ?? ""}`}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold ${
                  b.isNote
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-slate-50 text-[#1A0512] border border-slate-200/90"
                }`}
              >
                <span className="font-black text-[#A50064]">
                  {b.count}
                  {b.unit ? ` ${b.unit}` : ""}
                </span>
                <span>{b.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
