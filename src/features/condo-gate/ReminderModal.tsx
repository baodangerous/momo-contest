"use client";

import React, { useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buildPoliteReminderMessage } from "@/lib/core-engine";
import type { Order } from "@/types/khop";

interface ReminderModalProps {
  order: Order | null;
  onClose: () => void;
}

export function ReminderModal({ order, onClose }: ReminderModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const paymentLink = `https://tinting.momo.vn/pay/${order.orderCode.replace("#", "")}`;
  const message = buildPoliteReminderMessage(order, paymentLink);

  const handleCopy = () => {
    navigator.clipboard?.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF5FB] text-[#3F8FED]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-[#111827]">
                Nhắc nợ khéo — {order.orderCode}
              </h4>
              <p className="text-xs text-[#6B7280]">
                AI soạn sẵn, lịch sự, gắn kèm link tự khớp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#111827]">
          {message}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={
              copied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )
            }
            onClick={handleCopy}
          >
            {copied ? "Đã copy tin nhắn" : "Copy gửi Zalo / Group"}
          </Button>
        </div>
      </div>
    </div>
  );
}

