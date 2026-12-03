"use client";

import React from "react";
import { CheckCircle2, X } from "lucide-react";
import { formatVND } from "@/lib/core-engine";

export interface PaymentNotification {
  id: string;
  customerName: string;
  amount: number;
  orderCode?: string;
}

interface PaymentToastPillProps {
  notifications: PaymentNotification[];
  onDismiss: (id: string) => void;
}

/**
 * Nhãn pill nổi trượt lên ở góc màn hình khi tiền về,
 * VD: "Minh Phương vừa trả 65.000đ" — nền trắng, bóng đổ nhẹ, không dùng backdrop-filter.
 */
export function PaymentToastPill({
  notifications,
  onDismiss,
}: PaymentToastPillProps) {
  if (notifications.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Thông báo tiền về"
      className="pointer-events-none fixed bottom-24 left-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 md:bottom-6 md:left-6"
    >
      {notifications.map((item) => (
        <div
          key={item.id}
          role="status"
          className="animate-pill-slide-up pointer-events-auto inline-flex max-w-full items-center gap-2.5 rounded-full border border-pink-100/90 bg-white py-2 pl-2.5 pr-3 text-xs text-[#1F0A16] shadow-[0_16px_38px_-12px_rgba(31,10,22,0.18),0_4px_14px_-4px_rgba(165,0,100,0.12)]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D1FAE5] text-[#059669]">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 leading-snug">
            <span className="truncate font-extrabold text-[#1F0A16]">
              {item.customerName}
            </span>
            <span className="font-medium text-[#5B4352]">vừa trả</span>
            <span className="font-extrabold text-[#059669]">
              +{formatVND(item.amount)}
            </span>
            {item.orderCode && (
              <span className="rounded-full bg-[#FDF2F8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#A50064]">
                {item.orderCode}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Đóng thông báo"
            className="ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#8E7583] transition hover:bg-pink-50 hover:text-[#1F0A16] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
