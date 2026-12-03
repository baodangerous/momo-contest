"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Facebook,
  Loader2,
  MapPin,
  QrCode,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MomoUser } from "@/features/connect/types";
import { QuickGuideModal } from "@/features/connect/QuickGuideModal";

interface LoginStepProps {
  liveAvailable: boolean;
  notice?: string | null;
  extensionVersion?: string | null;
  onLoggedIn: (user: MomoUser) => void;
  onTryDemo: () => void;
  onOpenGroupGuide?: () => void;
}

export function LoginStep({
  liveAvailable,
  notice,
  onLoggedIn,
  onTryDemo,
}: LoginStepProps) {
  const [shopName, setShopName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const formValid = shopName.trim().length >= 2;

  const handleShopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValid || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/auth/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopName: shopName.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.shop) {
        setFormError(data.error || "Không mở được quán, thử lại nhé.");
        return;
      }
      onLoggedIn({
        shopId: data.shop.id,
        name: data.shop.ownerName,
        shopName: data.shop.shopName,
        phoneMasked: data.shop.phoneMasked,
        isReal: true,
      });
    } catch {
      setFormError("Lỗi kết nối, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid overflow-hidden rounded-3xl border border-pink-100/90 bg-white shadow-sm md:grid-cols-12">
      {/* Left: Visual Brand Panel */}
      <section className="bg-techday-hero relative flex flex-col justify-between gap-6 p-7 text-white md:col-span-5 sm:p-8">
        <div className="space-y-4">
          <h1 className="text-[26px] font-extrabold leading-[1.15] tracking-tight">
            Comment thành đơn.
            <br />
            <span className="text-accent-serif text-[34px] leading-[1.25]">
              Tiền về tự khớp.
            </span>
          </h1>
          <div className="overflow-hidden rounded-2xl border border-white/20 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cover-hero.jpg"
              alt="Tin Ting"
              className="h-40 w-full object-cover"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold text-pink-50">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/12 px-3 py-1 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5 text-[#FFD36E]" /> AI bóc đơn
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/12 px-3 py-1 backdrop-blur-xs">
            <MapPin className="h-3.5 w-3.5 text-[#FFD36E]" /> Bản đồ 3D
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/12 px-3 py-1 backdrop-blur-xs">
            <QrCode className="h-3.5 w-3.5 text-[#FFD36E]" /> MoMo QR
          </span>
        </div>
      </section>

      {/* Right: 1-step Login */}
      <section className="flex flex-col justify-between p-7 md:col-span-7 sm:p-9">
        <div className="space-y-5">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#1A0512]">
                Vào quán của bạn
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Nhập tên quán để bắt đầu nhận đơn ngay.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#A50064] transition hover:bg-pink-100 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Hướng dẫn nhanh
            </button>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleShopSubmit} className="space-y-3">
            <input
              id="tinting-shop-name"
              name="shopName"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Tên quán (VD: Bếp Nhà Minh, Bánh Cuốn KTX...)"
              aria-label="Tên quán"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-[#1A0512] outline-none transition focus:border-[#A50064] focus:bg-white focus:ring-2 focus:ring-pink-100"
            />

            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={!formValid || submitting}
              icon={
                submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )
              }
            >
              {submitting ? "Đang mở quán..." : "Bắt đầu ngay"}
            </Button>
          </form>

          {liveAvailable && (
            <>
              <div className="flex items-center gap-3 text-xs text-[#9CA3AF]">
                <span className="h-px flex-1 bg-slate-200" />
                hoặc
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = "/api/auth/facebook/start?basic=1";
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#166FE5] cursor-pointer"
                >
                  <Facebook className="h-4 w-4" />
                  Facebook cá nhân
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = "/api/auth/facebook/start";
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1877F2]/30 bg-[#EFF6FF] px-4 py-2.5 text-xs font-bold text-[#1877F2] transition hover:bg-[#DBEAFE] cursor-pointer"
                >
                  <Facebook className="h-4 w-4" />
                  Facebook Fanpage
                </button>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-[#6B7280]">
          <span>Xem thử với dữ liệu mẫu</span>
          <button
            type="button"
            onClick={onTryDemo}
            className="inline-flex items-center gap-1 font-bold text-[#A50064] hover:underline cursor-pointer"
          >
            Mở bản Demo <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <QuickGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onTryDemo={() => {
          setGuideOpen(false);
          onTryDemo();
        }}
        onStart={() => {
          setGuideOpen(false);
          window.setTimeout(() => document.getElementById("tinting-shop-name")?.focus(), 50);
        }}
      />
    </div>
  );
}
