"use client";

import React from "react";
import { Check } from "lucide-react";
import { TinTingLogo } from "@/components/ui/TinTingLogo";

export type FlowStep = "LOGIN" | "CONNECT" | "IMPORT" | "PROCESS";

const STEPS: Array<{ id: FlowStep; label: string }> = [
  { id: "CONNECT", label: "Kết nối" },
  { id: "IMPORT", label: "Chọn bài" },
  { id: "PROCESS", label: "Lên đơn" },
];

interface OnboardingLayoutProps {
  step: FlowStep;
  children: React.ReactNode;
  aside?: React.ReactNode;
}

export function OnboardingLayout({ step, children, aside }: OnboardingLayoutProps) {
  const showStepper = step !== "LOGIN";
  const isLogin = step === "LOGIN";
  const currentIdx = STEPS.findIndex((s) => s.id === step);

  return (
    <div
      className={`relative min-h-screen ${
        isLogin ? "bg-airy-aurora flex flex-col overflow-x-hidden" : "bg-[#FAF7F9]"
      }`}
    >
      {/* Nền ảnh Sài Gòn / Cầu Ba Son làm mờ dịu kiểu khí quyển — chỉ dùng cho màn Đăng nhập */}
      {isLogin && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/login-bg.jpg"
            alt=""
            className="h-full w-full scale-110 object-cover opacity-70 blur-[18px] brightness-105 saturate-[1.12]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(155deg, rgba(255,244,250,0.48) 0%, rgba(255,250,248,0.40) 48%, rgba(255,255,255,0.62) 100%)",
            }}
          />
        </div>
      )}

      <header
        className={`relative z-10 border-b ${
          isLogin
            ? "border-white/60 bg-white/75 backdrop-blur-md"
            : "border-pink-100/70 bg-white/95 backdrop-blur-sm"
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-3 py-3.5 ${
            isLogin ? "max-w-[1380px] px-5 sm:px-8 lg:px-12" : "max-w-5xl px-4"
          }`}
        >
          <TinTingLogo variant="badge" size="md" showWordmark />
          {aside}
        </div>
      </header>

      {showStepper && (
        <div className="relative z-10 mx-auto max-w-4xl px-4 pt-5">
          <ol className="flex items-center gap-2" aria-label="Tiến trình">
            {STEPS.map((s, i) => {
              const done = i < currentIdx;
              const active = i === currentIdx;
              return (
                <li key={s.id} className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                      done
                        ? "bg-[#A50064] text-white"
                        : active
                          ? "border-2 border-[#A50064] bg-white text-[#A50064]"
                          : "border border-slate-300 bg-white text-slate-400"
                    }`}
                    aria-current={active ? "step" : undefined}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      active ? "text-[#1A0512]" : done ? "text-[#A50064]" : "text-slate-400"
                    }`}
                  >
                    {s.label}
                  </span>
                  {i < STEPS.length - 1 && <span className="mx-1 h-px w-8 bg-slate-200" />}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <main
        className={`relative z-10 mx-auto w-full ${
          isLogin
            ? "flex flex-1 items-center max-w-[1380px] px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12"
            : "max-w-4xl px-4 pt-6 pb-16"
        }`}
      >
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
