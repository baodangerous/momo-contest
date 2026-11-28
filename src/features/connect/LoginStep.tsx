"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck, Smartphone, Sparkles, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MomoUser } from "@/features/connect/types";

interface LoginStepProps {
  onLoggedIn: (user: MomoUser) => void;
}

const DEMO_PHONE = "0912345678";

function maskPhone(phone: string): string {
  return `${phone.slice(0, 3)}x xxx ${phone.slice(-3)}`;
}

/**
 * Đăng nhập bằng MoMo — GIẢ LẬP cho bản thi: giả định người bán đã liên kết ví MoMo.
 * Không hỏi mật khẩu: bản thật sẽ đẩy yêu cầu xác nhận sang ứng dụng MoMo trên điện thoại.
 */
export function LoginStep({ onLoggedIn }: LoginStepProps) {
  const [phone, setPhone] = useState(DEMO_PHONE);
  const [stage, setStage] = useState<"FORM" | "WAITING" | "DONE">("FORM");
  const valid = /^0[35789]\d{8}$/.test(phone.replace(/\s/g, ""));

  useEffect(() => {
    if (stage === "WAITING") {
      const t = setTimeout(() => setStage("DONE"), 1600);
      return () => clearTimeout(t);
    }
    if (stage === "DONE") {
      const clean = phone.replace(/\s/g, "");
      const t = setTimeout(
        () =>
          onLoggedIn({
            name: "Lan Nguyễn",
            phoneMasked: maskPhone(clean),
            shopName: "Cơm Tấm Cô Lan",
          }),
        700
      );
      return () => clearTimeout(t);
    }
  }, [stage, phone, onLoggedIn]);

  return (
    <div className="grid overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-sm md:grid-cols-2">
      <section className="bg-techday-hero relative p-7 text-white sm:p-9">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Bán hàng trong nhóm, để Tin Ting lo phần đơn và tiền
        </h1>
        <ul className="mt-6 space-y-4 text-sm text-pink-50">
          <li className="flex gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Lên đơn từ bình luận</b> trên các bài bạn đã đăng, không cần
              chép tay.
            </span>
          </li>
          <li className="flex gap-3">
            <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Tiền về ví MoMo tự khớp đơn</b>, biết ngay ai chuyển thiếu.
            </span>
          </li>
          <li className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">SĐT, số phòng của khách được che</b> trước khi gửi cho AI.
            </span>
          </li>
        </ul>
      </section>

      <section className="p-7 sm:p-9">
        <h2 className="text-xl font-extrabold text-[#1A0512]">Đăng nhập bằng MoMo</h2>
        <p className="mt-1 text-sm text-[#6B7280]">
          Dùng số điện thoại đã liên kết ví MoMo của cửa hàng.
        </p>

        {stage === "FORM" && (
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) setStage("WAITING");
            }}
          >
            <label className="block">
              <span className="text-xs font-bold text-[#4B5563]">Số điện thoại</span>
              <input
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#1A0512] outline-none focus:border-[#A50064] focus:ring-2 focus:ring-pink-100"
                placeholder="09xx xxx xxx"
              />
              {!valid && phone.length >= 10 && (
                <span className="mt-1 block text-xs text-[#DC2626]">
                  Số điện thoại chưa đúng định dạng.
                </span>
              )}
            </label>
            <Button type="submit" size="lg" className="w-full" disabled={!valid}>
              Tiếp tục với MoMo
            </Button>
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-[#6B7280]">
              Bản thi đang <b>giả lập</b> bước này: không cần mật khẩu, không gửi số điện thoại đi
              đâu. Bản thật sẽ gửi yêu cầu xác nhận sang ứng dụng MoMo.
            </p>
          </form>
        )}

        {stage !== "FORM" && (
          <div className="mt-8 flex flex-col items-center rounded-2xl border border-pink-100 bg-pink-50/50 px-6 py-8 text-center">
            {stage === "WAITING" ? (
              <>
                <div className="relative">
                  <Smartphone className="h-12 w-12 text-[#A50064]" />
                  <Loader2 className="absolute -right-3 -top-2 h-5 w-5 animate-spin text-[#E1147B]" />
                </div>
                <p className="mt-4 text-sm font-bold text-[#1A0512]">
                  Mở ứng dụng MoMo để xác nhận đăng nhập
                </p>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Đã gửi yêu cầu tới {maskPhone(phone.replace(/\s/g, ""))}
                </p>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-12 w-12 text-[#10B981]" />
                <p className="mt-4 text-sm font-bold text-[#1A0512]">Đã xác nhận trên MoMo</p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
