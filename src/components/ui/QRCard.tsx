"use client";

import React, { useState } from "react";
import { Check, Copy, QrCode } from "lucide-react";
import { buildMoMoQRUrl, buildVietQRUrl, formatVND } from "@/lib/core-engine";

interface QRCardProps {
  provider?: "MOMO" | "SEPAY" | "CASSO" | "PAYOS";
  bankCode: string;
  accountNo: string;
  accountName: string;
  amount: number;
  orderCode: string;
  compact?: boolean;
  variant?: "default" | "glass";
}

export function QRCard({
  provider,
  bankCode,
  accountNo,
  accountName,
  amount,
  orderCode,
  compact = false,
  variant = "default",
}: QRCardProps) {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isMoMo = provider === "MOMO" || bankCode.toUpperCase() === "MOMO";
  const isGlass = variant === "glass";
  const memo = `TINTING ${orderCode.replace("#", "")}`;
  const qrUrl = isMoMo
    ? buildMoMoQRUrl({ accountNo, accountName, amount, orderCode })
    : buildVietQRUrl({ bankCode, accountNo, accountName, amount, orderCode });

  const handleCopy = () => {
    navigator.clipboard?.writeText(memo);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={
        isGlass
          ? "glass-airy-strong rounded-[32px] p-5 sm:p-6 text-center"
          : `rounded-2xl border bg-white p-4 text-center shadow-xs ${
              isMoMo ? "border-pink-200" : "border-slate-200"
            }`
      }
    >
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#A50064]">
          {isMoMo ? (
            <span className="rounded-full bg-[#A50064] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
              MoMo QR
            </span>
          ) : (
            <span className="rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-[#A50064]">
              VietQR Động
            </span>
          )}
          {isGlass && (
            <span className="rounded-full bg-[#FDF2F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#A50064]">
              Quét để thanh toán
            </span>
          )}
        </span>
        <span className="rounded-full bg-[#F6EEF2] px-2.5 py-0.5 font-mono font-bold text-[#1F0A16]">
          {orderCode}
        </span>
      </div>

      <div
        className={`mx-auto flex items-center justify-center overflow-hidden border bg-white ${
          isGlass
            ? "rounded-3xl border-[#F1E4EB] p-2.5 shadow-[0_8px_24px_-12px_rgba(165,0,100,0.18)]"
            : `rounded-xl ${isMoMo ? "border-pink-100" : "border-slate-100 bg-[#F8FAFC]"}`
        } ${compact ? "h-44 w-44" : "h-56 w-56"}`}
      >
        {!imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrUrl}
            alt={isMoMo ? `QR MoMo ${orderCode}` : `VietQR ${orderCode}`}
            className="h-full w-full object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 p-4 text-slate-500">
            <QrCode className="h-20 w-20 text-[#000000]" />
            <span className="text-xs font-semibold">{memo}</span>
          </div>
        )}
      </div>

      <div className="mt-3.5 space-y-1.5">
        <div
          className={`font-extrabold tracking-tight text-[#A50064] ${
            isGlass ? "text-2xl" : "text-xl"
          }`}
        >
          {formatVND(amount)}
        </div>
        <div className="text-xs font-medium text-[#5B4352]">
          {isMoMo ? "Ví MoMo" : bankCode} • {accountNo} • {accountName}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#1F0A16] transition cursor-pointer ${
            isGlass
              ? "rounded-full border border-[#EADBE3] bg-white/95 hover:border-pink-200 hover:bg-pink-50/70"
              : "rounded-lg bg-slate-100 hover:bg-slate-200"
          }`}
        >
          <span>ND: {memo}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#059669]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#5B4352]" />
          )}
        </button>
      </div>
    </div>
  );
}
