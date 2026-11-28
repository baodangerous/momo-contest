"use client";

import React, { useState } from "react";
import { BellRing, Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";
import { buildBulkReminderMessage, formatVND } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface BulkReminderModalProps {
  open: boolean;
  orders: Order[];
  onClose: () => void;
  onOpenSingleReminder: (order: Order) => void;
}

export function BulkReminderModal({
  open,
  orders,
  onClose,
  onOpenSingleReminder,
}: BulkReminderModalProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  useEscapeToClose(open, onClose);

  if (!open) return null;

  const unpaidOrders = orders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  );
  const groupMessage = buildBulkReminderMessage(unpaidOrders);

  const handleCopyAll = () => {
    if (!groupMessage) return;
    navigator.clipboard?.writeText(groupMessage);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-[#E11D48]">
              <BellRing className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-extrabold text-[#1A0512]">
                Nhắc tất cả khách chưa trả ({unpaidOrders.length} đơn)
              </h4>
              <p className="text-xs text-[#6B7280]">
                Copy 1 tin nhắn tổng hợp gửi vào nhóm hoặc nhắc từng người
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {unpaidOrders.length === 0 ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center text-xs font-bold text-emerald-800">
            Tất cả đơn trong đợt này đã thanh toán đủ!
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#1A0512] whitespace-pre-line">
              {groupMessage}
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                icon={copiedAll ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                onClick={handleCopyAll}
              >
                {copiedAll ? "Đã copy tin nhắn gửi nhóm" : "Copy gửi cả nhóm Zalo / FB"}
              </Button>
            </div>

            <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-[#6B7280]">
                Hoặc nhắc riêng từng khách:
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {unpaidOrders.map((o) => {
                  const remaining = Math.max(0, o.totalAmount - o.paidAmount);
                  return (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#1A0512]">{o.customerAlias}</span>{" "}
                        <span className="text-[#6B7280]">· {o.buildingOrTable}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-extrabold ${
                            o.status === "PARTIAL" ? "text-[#EF4444]" : "text-[#A50064]"
                          }`}
                        >
                          {o.status === "PARTIAL"
                            ? `Thiếu ${formatVND(remaining)}`
                            : formatVND(remaining)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSingleReminder(o);
                          }}
                          className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-[#1A0512] hover:bg-slate-200 cursor-pointer"
                        >
                          Nhắc riêng
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

