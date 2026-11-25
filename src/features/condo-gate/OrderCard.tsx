"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  ExternalLink,
  Pencil,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatVND } from "@/lib/core-engine";
import type { Order, OrderItem } from "@/types/khop";

interface OrderCardProps {
  order: Order;
  isSimulating?: boolean;
  onSimulateBankTransfer: (order: Order) => void;
  onOpenPaymentLink: (order: Order) => void;
  onOpenReminder: (order: Order) => void;
  onUpdateItem: (orderId: string, itemId: string, patch: Partial<OrderItem>) => void;
}

export function OrderCard({
  order,
  isSimulating,
  onSimulateBankTransfer,
  onOpenPaymentLink,
  onOpenReminder,
  onUpdateItem,
}: OrderCardProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const isPaid =
    order.status === "PAID" ||
    order.status === "OVERPAID" ||
    order.status === "DELIVERED";

  const startEdit = (item: OrderItem) => {
    setEditingItemId(item.id);
    setDraftName(item.name.replace(" (?)", ""));
  };

  const commitEdit = (item: OrderItem) => {
    onUpdateItem(order.id, item.id, {
      name: draftName.trim() || item.name,
      confidence: 1,
      note: item.note === "AI chưa rõ có trứng" || item.note === "AI chưa chắc món" ? "Đã xác nhận" : item.note,
    });
    setEditingItemId(null);
  };

  return (
    <div
      className={`rounded-2xl border p-3.5 transition-all duration-300 ${
        order.status === "PARTIAL"
          ? "bg-red-50/60 border-[#EF4444] animate-shake animate-pulse-danger"
          : isPaid
            ? "bg-emerald-50/45 border-[#10B981] animate-match-pop"
            : order.confidenceMin < 0.8
              ? "bg-amber-50/50 border-amber-300"
              : "bg-white border-slate-200/80"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="rounded-lg bg-[#A50064]/10 px-2 py-0.5 font-mono text-xs font-extrabold text-[#A50064]">
            {order.orderCode}
          </span>
          <span className="font-bold text-sm text-[#111827] truncate">
            {order.customerAlias}
          </span>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-2.5 space-y-1.5">
        {order.items.map((item) => {
          const isLowConf = item.confidence < 0.8;
          const isEditing = editingItemId === item.id;
          return (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                isLowConf
                  ? "bg-amber-100/80 border border-amber-300 text-amber-950"
                  : "bg-slate-50 text-[#111827]"
              }`}
            >
              {isEditing ? (
                <div className="flex flex-1 items-center gap-1.5">
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && commitEdit(item)}
                    className="w-full rounded-lg border border-amber-400 bg-white px-2 py-1 text-xs font-semibold outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => commitEdit(item)}
                    className="rounded-lg bg-[#10B981] p-1 text-white cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="flex flex-1 items-center gap-1.5 text-left cursor-pointer group"
                  title="Chạm để sửa nhanh"
                >
                  <span className="font-bold text-[#A50064]">{item.qty}x</span>
                  <span className="font-semibold">{item.name}</span>
                  {item.note && (
                    <span className="text-[11px] text-[#6B7280]">
                      ({item.note})
                    </span>
                  )}
                  {isLowConf && (
                    <span className="ml-auto inline-flex items-center gap-0.5 rounded-md bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                      <AlertTriangle className="h-3 w-3" />
                      Chạm sửa
                    </span>
                  )}
                  {!isLowConf && (
                    <Pencil className="ml-1 h-3 w-3 text-slate-400 opacity-0 group-hover:opacity-100 transition" />
                  )}
                </button>
              )}
              <span className="font-bold shrink-0">
                {formatVND(item.qty * item.unitPrice)}
              </span>
            </div>
          );
        })}
      </div>

      {order.lastSenderName && isPaid && (
        <div className="mt-2 rounded-lg bg-emerald-100/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
          Webhook khớp tự động từ bank: {order.lastSenderName}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="text-sm font-extrabold text-[#111827]">
          {formatVND(order.totalAmount)}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            icon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => onOpenPaymentLink(order)}
          >
            Link TT
          </Button>

          {!isPaid && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={<BellRing className="h-3.5 w-3.5 text-amber-600" />}
                onClick={() => onOpenReminder(order)}
              >
                Nhắc nợ
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={isSimulating}
                icon={<Zap className="h-3.5 w-3.5" />}
                onClick={() => onSimulateBankTransfer(order)}
              >
                {order.customerAlias === "Mèo Ú"
                  ? 'Giả lập "Mèo Ú" CK (NGUYEN THI HOA)'
                  : "Giả lập Bank CK"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

