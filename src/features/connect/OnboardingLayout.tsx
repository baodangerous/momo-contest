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
  const currentIdx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen bg-[#FAF7F9]">
      <header className="border-b border-pink-100/70 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <TinTingLogo variant="badge" size="md" showWordmark />
          {aside}
        </div>
      </header>

      {showStepper && (
        <div className="mx-auto max-w-4xl px-4 pt-5">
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
        className={`mx-auto px-4 pb-16 ${
          step === "LOGIN" ? "max-w-4xl pt-8 sm:pt-12" : "max-w-4xl pt-6"
        }`}
      >
        {children}
      </main>
    </div>
  );
}
