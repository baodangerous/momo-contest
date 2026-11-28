"use client";

import React from "react";
import { Check } from "lucide-react";
import { TinTingLogo } from "@/components/ui/TinTingLogo";

export type FlowStep = "LOGIN" | "CONNECT" | "IMPORT" | "PROCESS";

const STEPS: Array<{ id: FlowStep; label: string }> = [
  { id: "LOGIN", label: "Đăng nhập MoMo" },
  { id: "CONNECT", label: "Kết nối nền tảng" },
  { id: "IMPORT", label: "Chọn bài viết" },
  { id: "PROCESS", label: "Tạo đơn" },
];

interface OnboardingLayoutProps {
  step: FlowStep;
  children: React.ReactNode;
  /** Nút góc phải (VD: "Vào bảng đơn hàng") */
  aside?: React.ReactNode;
}

export function OnboardingLayout({ step, children, aside }: OnboardingLayoutProps) {
  const currentIdx = STEPS.findIndex((s) => s.id === step);
  return (
    <div className="min-h-screen bg-[#FBF7F9]">
      <header className="border-b border-pink-100/80 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <TinTingLogo variant="badge" size="md" showWordmark />
          {aside}
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pt-6">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-2" aria-label="Các bước">
          {STEPS.map((s, i) => {
            const done = i < currentIdx;
            const active = i === currentIdx;
            return (
              <li key={s.id} className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                    done
                      ? "bg-[#A50064] text-white"
                      : active
                        ? "border-2 border-[#A50064] text-[#A50064] bg-white"
                        : "border border-slate-300 text-slate-400 bg-white"
                  }`}
                  aria-current={active ? "step" : undefined}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span
                  className={`text-xs font-bold ${
                    active ? "text-[#1A0512]" : done ? "text-[#A50064]" : "text-slate-400"
                  }`}
                >
                  {s.label}
                </span>
                {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-slate-300 sm:w-10" />}
              </li>
            );
          })}
        </ol>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">{children}</main>
    </div>
  );
}
