"use client";

import React, { useState } from "react";
import { Check, Copy, Download, QrCode, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { QRCard } from "@/components/ui/QRCard";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";
import { buildPaymentQRMessage, formatVND } from "@/lib/core-engine";
import { RISKY_SELLER, TRUSTED_SELLER } from "@/lib/demo-data";
import type { BankConnectionConfig } from "./BankConnectModal";
import type { Order } from "@/types/khop";

interface SendQRModalProps {
  order: Order | null;
  bankConfig?: BankConnectionConfig;
  onClose: () => void;
}

export function SendQRModal({ order, bankConfig, onClose }: SendQRModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  useEscapeToClose(Boolean(order), onClose);

  if (!order) return null;

  const isRisky = order.sellerId === RISKY_SELLER.id;
  const provider = !isRisky && bankConfig?.provider ? bankConfig.provider : "MOMO";
  const bankCode = !isRisky && bankConfig?.bankCode ? bankConfig.bankCode : TRUSTED_SELLER.bankCode;
  const accountNo =
    !isRisky && bankConfig?.accountNo ? bankConfig.accountNo : TRUSTED_SELLER.accountNo;
  const accountName =
    !isRisky && bankConfig?.accountName ? bankConfig.accountName : TRUSTED_SELLER.accountName;
  const amount = Math.max(0, order.totalAmount - order.paidAmount);
  const message = buildPaymentQRMessage(order, amount);

  const downloadUrl = `/api/qr?${new URLSearchParams({
    provider,
    bank: bankCode,
    acc: accountNo,
    name: accountName,
    amount: String(amount),
    code: order.orderCode,
    download: "1",
  }).toString()}`;

  const fileBase = `QR-${order.orderCode.replace(/[^A-Za-z0-9-]/g, "")}`;

  /** VietQR trả về SVG: vẽ lại thành PNG để gửi qua Zalo/Messenger hoặc in ra được */
  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(downloadUrl);
      if (!res.ok) throw new Error("qr");
      const blob = await res.blob();
      let out: Blob = blob;
      if (blob.type.includes("svg")) {
        const src = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("svg"));
          img.src = src;
        });
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = (img.naturalWidth || 540) * scale;
        canvas.height = (img.naturalHeight || 640) * scale;
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(src);
        out = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b ?? blob), "image/png")
        );
      }
      const ext = out.type.includes("png") ? "png" : out.type.includes("svg") ? "svg" : "jpg";
      const href = URL.createObjectURL(out);
      const a = document.createElement("a");
      a.href = href;
      a.download = `${fileBase}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      window.open(downloadUrl, "_blank");
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Gửi QR cho ${order.customerAlias}`}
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
          provider={provider}
          bankCode={bankCode}
          accountNo={accountNo}
          accountName={accountName}
          amount={amount}
          orderCode={order.orderCode}
          compact
        />

        <div className="mt-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#1A0512] whitespace-pre-line break-words">
          {message}
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={downloading}
            icon={<Download className="h-4 w-4" />}
            onClick={handleDownload}
          >
            Tải QR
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
