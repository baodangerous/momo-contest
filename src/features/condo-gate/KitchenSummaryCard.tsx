"use client";

import React from "react";
import { ChefHat, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { CountUpNumber } from "@/components/ui/CountUpNumber";
import { aggregateKitchenItems } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface KitchenSummaryCardProps {
  orders: Order[];
}

export function KitchenSummaryCard({ orders }: KitchenSummaryCardProps) {
  const badges = aggregateKitchenItems(orders);
  const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = orders.reduce((s, o) => s + o.paidAmount, 0);
  const paidCount = orders.filter(
    (o) => o.status === "PAID" || o.status === "OVERPAID" || o.status === "DELIVERED"
  ).length;
  const pct = totalRevenue > 0 ? Math.min(100, Math.round((paidRevenue / totalRevenue) * 100)) : 0;

  return (
    <Card className="border-[#A50064]/15 bg-gradient-to-br from-white to-[#FDF2F8]/50">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A50064] text-white">
            <ChefHat className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              Tổng món cần nấu
            </h3>
            <p className="text-xs text-[#6B7280]">
              {orders.length} đơn • Đã khớp {paidCount}/{orders.length}
            </p>
          </div>
        </div>

        <div className="text-right">
          <div className="text-sm font-extrabold text-[#10B981] flex items-center justify-end gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <CountUpNumber value={paidRevenue} />
          </div>
          <div className="text-[11px] text-[#6B7280]">
            Tổng dự thu <CountUpNumber value={totalRevenue} /> ({pct}%)
          </div>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 mb-3">
        <div
          className="h-full rounded-full bg-[#10B981] transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {badges.length === 0 ? (
        <p className="text-xs text-[#6B7280]">Chưa có món nào.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <span
              key={`${b.isNote ? "n" : "d"}-${b.label}`}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold ${
                b.isNote
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-white text-[#111827] border border-slate-200 shadow-2xs"
              }`}
            >
              <span className="font-extrabold text-[#A50064]">{b.count}</span>
              <span>{b.label}</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

