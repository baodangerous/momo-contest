"use client";

import React, { useState } from "react";
import { Check, Copy, QrCode, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { QRCard } from "@/components/ui/QRCard";
import { buildPaymentQRMessage, formatVND } from "@/lib/core-engine";
import { RISKY_SELLER, TRUSTED_SELLER } from "@/lib/demo-data";
import type { Order } from "@/types/khop";

interface SendQRModalProps {
  order: Order | null;
  onClose: () => void;
}

export function SendQRModal({ order, onClose }: SendQRModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const seller =
    order.sellerId === RISKY_SELLER.id ? RISKY_SELLER : TRUSTED_SELLER;
  const amount = Math.max(0, order.totalAmount - order.paidAmount);
  const message = buildPaymentQRMessage(order, amount);

  const handleCopy = () => {
    navigator.clipboard?.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A50064]/10 text-[#A50064]">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-[#1A0512]">
                Thu tiền tại chỗ (Zero-Link) — {order.customerAlias}
              </h4>
              <p className="text-xs text-[#6B7280]">
                Shipper giơ VietQR trực tiếp hoặc khách tự mở app Tin Ting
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

        {/* Zero-Link Anti-Scam Notice */}
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>
            <b>Zero-Link:</b> Không tạo đường link thả dưới bình luận Facebook để
            chặn kẻ gian giả mạo cú pháp lừa đảo.
          </span>
        </div>

        <div className="mb-3 flex items-center justify-between rounded-xl bg-[#A50064] px-3.5 py-2 text-white">
          <span className="text-sm font-extrabold truncate">
            {order.customerAlias} ({order.buildingOrTable})
          </span>
          <span className="text-sm font-black shrink-0">{formatVND(amount)}</span>
        </div>

        <QRCard
          bankCode={seller.bankCode}
          accountNo={seller.accountNo}
          accountName={seller.accountName}
          amount={amount}
          orderCode={order.orderCode}
          compact
        />

        <div className="mt-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#1A0512] whitespace-pre-line break-words">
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
            {copied ? "Đã copy thông báo Zero-Link" : "Copy thông báo (Không link)"}
          </Button>
        </div>
      </div>
    </div>
  );
}
