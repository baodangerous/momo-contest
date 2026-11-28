"use client";

import React, { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatVND } from "@/lib/core-engine";
import type { Order, PaymentTransaction } from "@/types/khop";

interface UnmatchedQueueCardProps {
  transactions: PaymentTransaction[];
  unpaidOrders: Order[];
  onAssign: (txId: string, orderId: string) => Promise<void>;
}

export function UnmatchedQueueCard({
  transactions,
  unpaidOrders,
  onAssign,
}: UnmatchedQueueCardProps) {
  const [selectedOrderByTx, setSelectedOrderByTx] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);

  if (transactions.length === 0) return null;

  const handleAssign = async (txId: string) => {
    const orderId = selectedOrderByTx[txId] || unpaidOrders[0]?.id;
    if (!orderId) return;
    setAssigningId(txId);
    try {
      await onAssign(txId, orderId);
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/75 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-amber-700 shrink-0" />
          <div>
            <h3 className="text-sm font-extrabold text-amber-950">
              Tiền về chưa khớp ({transactions.length} giao dịch)
            </h3>
            <p className="text-xs text-amber-800">
              Khách chuyển thiếu mã đơn hoặc gõ sai nội dung — chọn đúng đơn để gán tay
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {transactions.map((tx) => {
          const picked = selectedOrderByTx[tx.id] || unpaidOrders[0]?.id || "";
          return (
            <div
              key={tx.id}
              className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-[#10B981]">
                    +{formatVND(tx.amount)}
                  </span>
                  <span className="font-bold text-[#1A0512]">{tx.senderName}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#6B7280] truncate">
                  Nội dung CK: &ldquo;{tx.description}&rdquo;
                </div>
              </div>

              {unpaidOrders.length > 0 ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={picked}
                    onChange={(e) =>
                      setSelectedOrderByTx((prev) => ({
                        ...prev,
                        [tx.id]: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1A0512] outline-none"
                  >
                    {unpaidOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.customerAlias} · {o.orderCode} ({formatVND(o.totalAmount)})
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={assigningId === tx.id}
                    icon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => handleAssign(tx.id)}
                  >
                    Gán vào đơn
                  </Button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Không còn đơn chưa trả
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

