"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Landmark, Sparkles, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";

export interface BankConnectionConfig {
  provider: "MOMO" | "SEPAY" | "CASSO" | "PAYOS";
  bankCode: string;
  accountNo: string;
  accountName: string;
  partnerCode?: string;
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
  recommended?: boolean;
}> = [
  {
    id: "MOMO",
    name: "Ví MoMo / MoMo Business",
    desc: "QR MoMo động · đối soát tức thì qua MoMo IPN",
    recommended: true,
  },
  { id: "SEPAY", name: "SePay", desc: "Ngân hàng Việt Nam · VietQR" },
  { id: "CASSO", name: "Casso", desc: "Tự động báo giao dịch ngân hàng" },
  { id: "PAYOS", name: "payOS", desc: "VietQR chuẩn Napas" },
];

const POPULAR_BANKS = ["MB", "VCB", "TCB", "ACB", "BIDV", "VPB", "TPB"];

export function BankConnectModal({
  open,
  config,
  onSave,
  onClose,
}: BankConnectModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [provider, setProvider] = useState<BankConnectionConfig["provider"]>(config.provider);
  const [bankCode, setBankCode] = useState(config.bankCode === "MOMO" ? "MB" : config.bankCode);
  const [accountNo, setAccountNo] = useState(config.accountNo);
  const [accountName, setAccountName] = useState(config.accountName);
  const [partnerCode, setPartnerCode] = useState(config.partnerCode ?? "");
  const [copiedUrl, setCopiedUrl] = useState(false);
  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setProvider(config.provider);
    setBankCode(config.bankCode === "MOMO" ? "MB" : config.bankCode || "MB");
    setAccountNo(config.accountNo);
    setAccountName(config.accountName);
    setPartnerCode(config.partnerCode ?? "");
  }, [open, config]);

  if (!open) return null;

  const isMoMo = provider === "MOMO";
  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhook/payment`
      : "https://momo-tin-ting.vercel.app/api/webhook/payment";

  const copyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const finishConnect = () => {
    onSave({
      provider,
      bankCode: isMoMo ? "MOMO" : bankCode.trim().toUpperCase() || "MB",
      accountNo: accountNo.replace(/\s+/g, "") || "0909123456",
      accountName: accountName.trim().toUpperCase() || "NGUYEN THI LAN",
      partnerCode: isMoMo ? partnerCode.trim() || undefined : undefined,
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
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A50064] text-white shadow-xs">
              {isMoMo ? <Wallet className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
            </span>
            <div>
              <h4 className="text-sm font-extrabold text-[#1A0512]">Liên kết nhận tiền</h4>
              <p className="text-xs text-[#6B7280]">Tiền về là đơn tự đổi sang Đã trả</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Step Indicator */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          {[
            [1, "1. Chọn kênh"],
            [2, isMoMo ? "2. Ví MoMo" : "2. Tài khoản"],
            [3, "3. Hoàn tất"],
          ].map(([num, label]) => (
            <button
              key={String(num)}
              type="button"
              onClick={() => setStep(num as 1 | 2 | 3)}
              className={`rounded-lg px-2 py-1.5 text-center transition cursor-pointer ${
                step === num
                  ? "bg-[#A50064] text-white"
                  : step > Number(num)
                    ? "border border-emerald-200 bg-emerald-50 text-[#10B981]"
                    : "bg-slate-100 text-[#6B7280]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-2">
            {PROVIDERS.map((p) => {
              const selected = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition cursor-pointer ${
                    selected
                      ? p.recommended
                        ? "border-[#A50064] bg-gradient-to-r from-[#FDF2F8] to-white shadow-2xs"
                        : "border-[#A50064] bg-pink-50/40"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#1A0512]">{p.name}</span>
                      {p.recommended && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#A50064] px-2 py-0.5 text-[10px] font-bold text-white">
                          <Sparkles className="h-2.5 w-2.5" /> Ưu tiên
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B7280]">{p.desc}</div>
                  </div>
                  {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A50064]" />}
                </button>
              );
            })}
            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setStep(2)}>
                Tiếp tục →
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            {isMoMo ? (
              <>
                <label className="block text-[11px] font-bold text-[#4B5563]">
                  Số điện thoại Ví MoMo
                  <input
                    id="momo-phone"
                    name="momoPhone"
                    inputMode="tel"
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value)}
                    placeholder="0909123456"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold outline-none focus:border-[#A50064]"
                  />
                </label>
                <label className="block text-[11px] font-bold text-[#4B5563]">
                  Tên chủ ví MoMo (không dấu)
                  <input
                    id="momo-owner"
                    name="momoOwner"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="NGUYEN THI LAN"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold uppercase outline-none focus:border-[#A50064]"
                  />
                </label>
                <label className="block text-[11px] font-bold text-[#4B5563]">
                  Partner Code MoMo Business{" "}
                  <span className="font-normal text-[#9CA3AF]">(tùy chọn)</span>
                  <input
                    id="momo-partner"
                    name="momoPartner"
                    value={partnerCode}
                    onChange={(e) => setPartnerCode(e.target.value)}
                    placeholder="Để trống nếu dùng Ví MoMo cá nhân"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064]"
                  />
                </label>
              </>
            ) : (
              <>
                <div>
                  <div className="mb-1.5 text-[11px] font-bold text-[#4B5563]">Chọn nhanh ngân hàng</div>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_BANKS.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setBankCode(code)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                          bankCode.toUpperCase() === code
                            ? "bg-[#A50064] text-white"
                            : "border border-slate-200 bg-slate-50 text-[#4B5563] hover:bg-pink-50"
                        }`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] font-bold text-[#4B5563]">
                    Mã NH
                    <input
                      id="bank-code"
                      name="bankCode"
                      value={bankCode}
                      onChange={(e) => setBankCode(e.target.value)}
                      placeholder="MB"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold uppercase outline-none focus:border-[#A50064]"
                    />
                  </label>
                  <label className="col-span-2 text-[11px] font-bold text-[#4B5563]">
                    Số tài khoản
                    <input
                      id="bank-account"
                      name="bankAccount"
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
                    id="bank-owner"
                    name="bankOwner"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="NGUYEN THI LAN"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold uppercase outline-none focus:border-[#A50064]"
                  />
                </label>
              </>
            )}

            <div className="flex justify-between pt-1">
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
            <div
              className={`rounded-xl border p-3 text-xs ${
                isMoMo
                  ? "border-pink-200 bg-pink-50/70 text-[#4D042D]"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              <div className="flex items-center gap-1.5 font-extrabold">
                {isMoMo ? (
                  <Wallet className="h-4 w-4 text-[#A50064]" />
                ) : (
                  <Landmark className="h-4 w-4 text-[#10B981]" />
                )}
                {isMoMo ? `Ví MoMo · ${accountNo}` : `${provider} · ${bankCode} ${accountNo}`}
              </div>
              <p className="mt-1 text-[11px] opacity-85">
                {isMoMo
                  ? "QR MoMo đã sẵn sàng. Nếu dùng MoMo Business, dán IPN URL sau để tự khớp đơn:"
                  : `Dán Webhook URL vào ${provider} để tiền về là tự khớp đơn:`}
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
              <code className="flex-1 truncate font-mono text-[11px] text-[#1A0512]">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={copyWebhook}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#1A0512] cursor-pointer"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedUrl ? "Đã copy" : "Copy"}
              </button>
            </div>

            <div className="flex justify-between pt-1">
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                ← Quay lại
              </Button>
              <Button
                variant={isMoMo ? "primary" : "success"}
                size="sm"
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={finishConnect}
              >
                Hoàn tất
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
