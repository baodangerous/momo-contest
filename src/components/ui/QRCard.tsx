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
}

export function QRCard({
  provider,
  bankCode,
  accountNo,
  accountName,
  amount,
  orderCode,
  compact = false,
}: QRCardProps) {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isMoMo = provider === "MOMO" || bankCode.toUpperCase() === "MOMO";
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
      className={`rounded-2xl border bg-white p-4 text-center shadow-xs ${
        isMoMo ? "border-pink-200" : "border-slate-200"
      }`}
    >
      <div className="mb-2 flex items-center justify-between text-xs">
        <span
          className={`inline-flex items-center gap-1.5 font-extrabold ${
            isMoMo ? "text-[#A50064]" : "text-[#A50064]"
          }`}
        >
          {isMoMo ? (
            <span className="rounded-md bg-[#A50064] px-2 py-0.5 text-[10px] font-extrabold text-white">
              MoMo QR
            </span>
          ) : (
            "VietQR Động"
          )}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono font-bold text-[#111827]">
          {orderCode}
        </span>
      </div>

      <div
        className={`mx-auto flex items-center justify-center overflow-hidden rounded-xl border bg-[#F8FAFC] ${
          isMoMo ? "border-pink-100 bg-white" : "border-slate-100"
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
            <QrCode className="h-20 w-20 text-[#A50064]" />
            <span className="text-xs font-semibold">{memo}</span>
          </div>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="text-xl font-extrabold text-[#A50064]">
          {formatVND(amount)}
        </div>
        <div className="text-xs text-[#6B7280]">
          {isMoMo ? "Ví MoMo" : bankCode} • {accountNo} • {accountName}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs font-semibold text-[#111827] transition hover:bg-slate-200 cursor-pointer"
        >
          <span>ND: {memo}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#10B981]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#6B7280]" />
          )}
        </button>
      </div>
    </div>
  );
}
