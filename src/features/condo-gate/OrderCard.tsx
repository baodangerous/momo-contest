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
  onUpdateItem: (
    orderId: string,
    itemId: string,
    patch: Partial<OrderItem>
  ) => void;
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
      note:
        item.note === "AI chưa rõ có trứng" || item.note === "AI chưa chắc món"
          ? "Đã xác nhận"
          : item.note,
    });
    setEditingItemId(null);
  };

  const isShortfall = order.status === "PARTIAL";
  const shortfall = Math.max(0, order.totalAmount - order.paidAmount);

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-all duration-300 ${
        isShortfall
          ? "bg-red-50/80 border-2 border-[#EF4444] animate-shake animate-pulse-danger"
          : isPaid
            ? "bg-emerald-50/45 border-[#10B981] animate-match-pop"
            : order.confidenceMin < 0.8
              ? "bg-amber-50/55 border-amber-300 border-l-4 border-l-[#F59E0B]"
              : "bg-white border-rose-200/80 border-l-4 border-l-[#F43F5E] hover:shadow-xs"
      }`}
    >
      <div>
        {isShortfall && (
          <div className="mb-2 flex items-center justify-between rounded-xl bg-[#EF4444] px-2.5 py-1 text-[11px] font-extrabold text-white">
            <span>⚠ CHUYỂN THIẾU {formatVND(shortfall)}</span>
            <span>Đã trả {formatVND(order.paidAmount)}</span>
          </div>
        )}

        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="rounded-lg bg-[#A50064]/10 px-2 py-0.5 font-mono text-xs font-extrabold text-[#A50064]">
                {order.orderCode}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#6B7280]">
                {order.buildingOrTable}
              </span>
            </div>
            <div className="mt-1 font-bold text-sm text-[#1A0512] truncate">
              {order.customerAlias}
            </div>
          </div>
          <StatusBadge
            status={order.status}
            shortfallText={isShortfall ? `Thiếu ${formatVND(shortfall)}` : undefined}
          />
        </div>

        {/* Items */}
        <div className="mt-2.5 space-y-1.5">
          {order.items.map((item) => {
            const isLowConf = item.confidence < 0.8;
            const isEditing = editingItemId === item.id;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                  isLowConf
                    ? "bg-amber-100/85 border border-amber-300 text-amber-950"
                    : "bg-slate-50 text-[#1A0512]"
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
                    className="flex flex-1 items-center gap-1 text-left cursor-pointer group min-w-0"
                    title="Chạm để sửa nhanh"
                  >
                    <span className="font-bold text-[#A50064] shrink-0">
                      {item.unit ? `${item.qty} ${item.unit}` : `${item.qty}x`}
                    </span>
                    <span className="font-semibold truncate">{item.name}</span>
                    {item.note && (
                      <span className="text-[11px] text-[#6B7280] truncate">
                        ({item.note})
                      </span>
                    )}
                    {isLowConf ? (
                      <span className="ml-auto shrink-0 inline-flex items-center gap-0.5 rounded-md bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        <AlertTriangle className="h-3 w-3" />
                        Sửa
                      </span>
                    ) : (
                      <Pencil className="ml-auto h-3 w-3 shrink-0 text-slate-400 opacity-0 group-hover:opacity-100 transition" />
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
          <div className="mt-2 rounded-lg bg-emerald-100/75 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 truncate">
            ✓ Khớp bank: {order.lastSenderName}
          </div>
        )}
      </div>

      {/* Footer Price + Compact Actions */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="text-sm font-extrabold text-[#1A0512] shrink-0">
          {formatVND(order.totalAmount)}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="px-2"
            title="Mở Link thanh toán người mua"
            icon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => onOpenPaymentLink(order)}
          >
            Link
          </Button>

          {!isPaid && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="px-2"
                title="Nhắc nợ khéo"
                icon={<BellRing className="h-3.5 w-3.5 text-amber-600" />}
                onClick={() => onOpenReminder(order)}
              />
              <Button
                variant="primary"
                size="sm"
                loading={isSimulating}
                icon={<Zap className="h-3.5 w-3.5" />}
                onClick={() => onSimulateBankTransfer(order)}
              >
                {order.customerAlias === "Mèo Ú" ? "CK Mèo Ú" : "Giả lập CK"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
