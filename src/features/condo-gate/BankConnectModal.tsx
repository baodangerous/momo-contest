"use client";

import React, { useState } from "react";
import { Building2, Check, CheckCircle2, Copy, Landmark, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";

export interface BankConnectionConfig {
  provider: "SEPAY" | "CASSO" | "PAYOS";
  bankCode: string;
  accountNo: string;
  accountName: string;
  connected: boolean;
}

interface BankConnectModalProps {
  open: boolean;
  config: BankConnectionConfig;
  onSave: (next: BankConnectionConfig) => void;
  onClose: () => void;
}

const PROVIDERS: Array<{
  id: BankConnectionConfig["provider"];
  name: string;
  desc: string;
}> = [
  { id: "SEPAY", name: "SePay", desc: "Phổ biến, miễn phí gói cơ bản" },
  { id: "CASSO", name: "Casso", desc: "Hỗ trợ nhiều ngân hàng nội địa" },
  { id: "PAYOS", name: "payOS", desc: "Liên kết VietQR chuẩn Napas" },
];

export function BankConnectModal({
  open,
  config,
  onSave,
  onClose,
}: BankConnectModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [provider, setProvider] = useState(config.provider);
  const [bankCode, setBankCode] = useState(config.bankCode);
  const [accountNo, setAccountNo] = useState(config.accountNo);
  const [accountName, setAccountName] = useState(config.accountName);
  const [copiedUrl, setCopiedUrl] = useState(false);
  useEscapeToClose(open, onClose);

  if (!open) return null;

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhook/payment`
      : "https://tinting.app/api/webhook/payment";

  const copyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const finishConnect = () => {
    onSave({
      provider,
      bankCode: bankCode.trim().toUpperCase() || "MB",
      accountNo: accountNo.trim() || "0909123456",
      accountName: accountName.trim().toUpperCase() || "NGUYEN THI LAN",
      connected: true,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A50064]/10 text-[#A50064]">
              <Landmark className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-extrabold text-[#1A0512]">
                Kết nối ngân hàng trong 3 chạm
              </h4>
              <p className="text-xs text-[#6B7280]">
                Tiền về tài khoản là đơn tự đổi sang Đã trả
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

        {/* 3-Step Indicator */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          {[
            [1, "1. Chọn cổng"],
            [2, "2. Tài khoản"],
            [3, "3. Hoàn tất"],
          ].map(([num, label]) => (
            <button
              key={String(num)}
              type="button"
              onClick={() => setStep(num as 1 | 2 | 3)}
              className={`rounded-lg py-1.5 px-2 text-center transition cursor-pointer ${
                step === num
                  ? "bg-[#A50064] text-white"
                  : step > Number(num)
                    ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                    : "bg-slate-100 text-[#6B7280]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-2">
            <p className="text-xs text-[#4B5563]">
              Chọn dịch vụ tự động báo tiền về tài khoản ngân hàng của bạn:
            </p>
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProvider(p.id)}
                className={`w-full flex items-center justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                  provider === p.id
                    ? "border-[#A50064] bg-pink-50/50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold text-[#1A0512]">{p.name}</div>
                  <div className="text-[11px] text-[#6B7280]">{p.desc}</div>
                </div>
                {provider === p.id && (
                  <CheckCircle2 className="h-4 w-4 text-[#A50064]" />
                )}
              </button>
            ))}
            <div className="pt-2 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setStep(2)}>
                Tiếp tục →
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2.5">
            <p className="text-xs text-[#4B5563]">
              Nhập tài khoản nhận tiền để hệ thống tạo mã VietQR riêng cho từng đơn:
            </p>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] font-bold text-[#4B5563]">
                Ngân hàng
                <input
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  placeholder="MB"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold uppercase outline-none focus:border-[#A50064]"
                />
              </label>
              <label className="col-span-2 text-[11px] font-bold text-[#4B5563]">
                Số tài khoản
                <input
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  placeholder="0909123456"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold outline-none focus:border-[#A50064]"
                />
              </label>
            </div>
            <label className="block text-[11px] font-bold text-[#4B5563]">
              Tên chủ tài khoản (không dấu)
              <input
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="NGUYEN THI LAN"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold uppercase outline-none focus:border-[#A50064]"
              />
            </label>
            <div className="pt-2 flex justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                ← Quay lại
              </Button>
              <Button variant="primary" size="sm" onClick={() => setStep(3)}>
                Tiếp tục →
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950">
              <div className="font-extrabold flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-[#10B981]" />
                Cổng {provider} · {bankCode} {accountNo}
              </div>
              <p className="mt-1 text-[11px] text-emerald-800">
                Dán đường dẫn báo giao dịch dưới đây vào mục cấu hình của{" "}
                <b>{provider}</b> để tiền về là tự khớp đơn ngay:
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
              <code className="flex-1 truncate text-[11px] font-mono text-[#1A0512]">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={copyWebhook}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-[#1A0512] cursor-pointer"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedUrl ? "Đã copy" : "Copy"}
              </button>
            </div>

            <div className="pt-1 flex justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                ← Quay lại
              </Button>
              <Button
                variant="success"
                size="sm"
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={finishConnect}
              >
                Hoàn tất kết nối
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

