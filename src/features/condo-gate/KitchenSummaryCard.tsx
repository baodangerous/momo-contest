"use client";

import React from "react";
import { ChefHat, CheckCircle2, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CountUpNumber } from "@/components/ui/CountUpNumber";
import { aggregateKitchenItems } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface KitchenSummaryCardProps {
  orders: Order[];
  isStorming?: boolean;
  onRunWebhookStorm?: () => void;
}

export function KitchenSummaryCard({
  orders,
  isStorming = false,
  onRunWebhookStorm,
}: KitchenSummaryCardProps) {
  const badges = aggregateKitchenItems(orders);
  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + o.paidAmount, 0);
  const paidCount = orders.filter(
    (o) =>
      o.status === "PAID" ||
      o.status === "OVERPAID" ||
      o.status === "DELIVERED"
  ).length;
  const unpaidCount = orders.filter((o) => o.status === "PENDING").length;
  const lowConfCount = orders.filter((o) => o.confidenceMin < 0.8).length;
  const pct =
    totalRevenue > 0
      ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100))
      : 0;

  return (
    <Card className="h-full flex flex-col justify-between border-[#A50064]/15 bg-gradient-to-br from-white via-white to-[#FDF2F8]/60">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A50064] text-white shadow-xs">
              <ChefHat className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#1A0512]">
                Tổng món cần nấu
              </h3>
              <p className="text-xs text-[#6B7280]">
                {orders.length} đơn • Khớp {paidCount}/{orders.length}
                {lowConfCount > 0 ? ` • ${lowConfCount} cần kiểm` : ""}
              </p>
            </div>
          </div>

          {unpaidCount > 0 && onRunWebhookStorm && (
            <Button
              variant="success"
              size="sm"
              loading={isStorming}
              icon={<Zap className="h-3.5 w-3.5" />}
              onClick={onRunWebhookStorm}
            >
              Bão Webhook ({Math.min(10, unpaidCount)} đơn)
            </Button>
          )}
        </div>

        {/* KPI Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="rounded-xl bg-emerald-50/80 border border-emerald-200/70 px-3 py-2">
            <div className="text-[11px] font-semibold text-emerald-800">
              Đã khớp tiền
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-[#10B981] flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <CountUpNumber value={paidRevenue} />
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
            <div className="text-[11px] font-semibold text-[#6B7280]">
              Tổng dự thu
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-[#1A0512]">
              <CountUpNumber value={totalRevenue} />
            </div>
          </div>
          <div className="rounded-xl bg-pink-50/60 border border-pink-200/70 px-3 py-2">
            <div className="text-[11px] font-semibold text-[#7A0047]">
              Tỉ lệ khớp
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-extrabold text-[#A50064]">
              {pct}%
            </div>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 mb-3.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Dish & Kitchen Note Pills */}
      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1.5">
          Bếp chuẩn bị
        </div>
        {badges.length === 0 ? (
          <p className="text-xs text-[#6B7280]">Chưa có món nào.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span
                key={`${b.isNote ? "n" : "d"}-${b.label}`}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  b.isNote
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-white text-[#1A0512] border border-slate-200 shadow-2xs"
                }`}
              >
                <span className="font-extrabold text-[#A50064]">{b.count}</span>
                <span>{b.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
