"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Facebook,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MomoUser } from "@/features/connect/types";
import { QuickGuideModal } from "@/features/connect/QuickGuideModal";

/** Mã QR mini minh hoạ cho thẻ nổi trên màn Đăng nhập */
function MiniQRGraphic() {
  return (
    <svg
      viewBox="0 0 21 21"
      className="h-12 w-12 shrink-0 text-[#000000] xl:h-14 xl:w-14"
      aria-hidden="true"
    >
      {/* 3 ô định vị QR */}
      <rect x="0" y="0" width="7" height="7" rx="1.2" fill="currentColor" />
      <rect x="1.5" y="1.5" width="4" height="4" rx="0.5" fill="#FFFFFF" />
      <rect x="2.5" y="2.5" width="2" height="2" rx="0.3" fill="currentColor" />

      <rect x="14" y="0" width="7" height="7" rx="1.2" fill="currentColor" />
      <rect x="15.5" y="1.5" width="4" height="4" rx="0.5" fill="#FFFFFF" />
      <rect x="16.5" y="2.5" width="2" height="2" rx="0.3" fill="currentColor" />

      <rect x="0" y="14" width="7" height="7" rx="1.2" fill="currentColor" />
      <rect x="1.5" y="15.5" width="4" height="4" rx="0.5" fill="#FFFFFF" />
      <rect x="2.5" y="16.5" width="2" height="2" rx="0.3" fill="currentColor" />

      {/* Các ô dữ liệu minh hoạ */}
      <rect x="9" y="1" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="9" y="6" width="3" height="2" rx="0.4" fill="currentColor" />
      <rect x="1" y="9" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="5" y="9" width="2" height="3" rx="0.4" fill="currentColor" />
      <rect x="9" y="9" width="3" height="3" rx="0.6" fill="currentColor" />
      <rect x="14" y="9" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="18" y="9" width="2" height="3" rx="0.4" fill="currentColor" />
      <rect x="9" y="14" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="12" y="13" width="2" height="3" rx="0.4" fill="currentColor" />
      <rect x="15" y="14" width="3" height="2" rx="0.4" fill="currentColor" />
      <rect x="9" y="18" width="3" height="2" rx="0.4" fill="currentColor" />
      <rect x="14" y="18" width="2" height="2" rx="0.4" fill="currentColor" />
      <rect x="18" y="17" width="3" height="3" rx="0.5" fill="currentColor" />
    </svg>
  );
}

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
    <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-16">
      {/* Left: Editorial Headline + Floating Card Collage */}
      <section className="space-y-6 xl:space-y-8 lg:col-span-7">
        <div className="space-y-3.5 xl:space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/95 bg-white/90 px-4 py-1.5 text-xs font-bold text-[#A50064] shadow-[0_8px_22px_-8px_rgba(165,0,100,0.22)] sm:text-[13px]">
            <Sparkles className="h-3.5 w-3.5" />
            Gom đơn &amp; khớp tiền tự động cho bếp nhà
          </span>

          <h1 className="text-[34px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#1F0A16] sm:text-[46px] lg:text-[52px] xl:text-[60px]">
            Bình luận là có đơn,
            <br />
            <span className="text-[#A50064]">quét là có tiền.</span>
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-[#4A3442] sm:text-base xl:text-[17px]">
            Tự bóc đơn từ bình luận Facebook, Zalo theo từng tòa nhà, gửi mã QR
            MoMo / VietQR và tự gạch đơn ngay khi tiền về.
          </p>
        </div>

        {/* Ghép thẻ nổi (Floating Card Collage) scale mượt theo màn hình, không đè chữ */}
        <div className="relative mx-auto w-full max-w-[660px] pt-5 pb-10 sm:min-h-[385px] sm:pt-7 lg:mx-0 xl:min-h-[435px] xl:pt-8">
          {/* Ảnh món ăn chính hơi nghiêng */}
          <div className="relative z-10 mx-auto w-[86%] -rotate-2 overflow-hidden rounded-[28px] border-4 border-white/95 bg-white shadow-[0_28px_60px_-22px_rgba(165,0,100,0.26)] sm:mx-0 sm:ml-6 sm:w-[66%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/food-comtam.jpg"
              alt="Cơm tấm sườn bì được đặt qua Tin Ting"
              className="h-52 w-full object-cover sm:h-60 xl:h-[275px]"
            />
            <div className="flex items-center gap-2 bg-white px-4 py-3 text-xs sm:text-[13px]">
              <span className="truncate font-bold text-[#1F0A16]">Cơm tấm sườn bì</span>
              <span className="text-[#C7B2BE]">·</span>
              <span className="shrink-0 font-extrabold text-[#A50064]">65.000đ</span>
            </div>
          </div>

          {/* Ảnh món ăn phụ chồng nhẹ phía sau góc phải */}
          <div className="pointer-events-none absolute right-2 top-6 hidden w-44 rotate-3 overflow-hidden rounded-3xl border-4 border-white/95 bg-white shadow-[0_22px_48px_-18px_rgba(31,10,22,0.22)] sm:block xl:w-52">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/food-tradao.jpg"
              alt="Trà đào cam sả"
              className="h-32 w-full object-cover xl:h-40"
            />
          </div>

          {/* Thẻ nổi 1: Bình luận "2 sườn bì" */}
          <div className="relative z-20 -mt-5 ml-1 inline-flex max-w-[290px] items-center gap-3 rounded-2xl border border-pink-100/90 bg-white/96 px-4 py-2.5 shadow-[0_16px_36px_-12px_rgba(31,10,22,0.18)] sm:absolute sm:-left-1 sm:top-0 sm:mt-0 sm:ml-0 sm:-rotate-1 xl:px-4.5 xl:py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-[#A50064]">
              <MessageCircle className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] font-semibold text-[#5B4352] xl:text-xs">
                Minh Phương · vừa bình luận
              </div>
              <div className="truncate text-xs font-extrabold text-[#1F0A16] xl:text-sm">
                &ldquo;2 sườn bì, 1 chả · P302&rdquo;
              </div>
            </div>
          </div>

          {/* Thẻ nổi 2: Thẻ đơn "Tòa B · 14 đơn" */}
          <div className="relative z-20 mt-2.5 ml-auto flex w-fit items-center gap-3 rounded-2xl border border-pink-100/90 bg-white/96 px-4 py-2.5 shadow-[0_16px_36px_-12px_rgba(165,0,100,0.2)] sm:absolute sm:right-0 sm:top-[136px] sm:mt-0 sm:rotate-2 xl:top-[158px] xl:px-4.5 xl:py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F8] text-[#A50064]">
              <MapPin className="h-4.5 w-4.5" />
            </span>
            <div className="leading-tight">
              <div className="text-xs font-extrabold text-[#1F0A16] xl:text-sm">Tòa B · 14 đơn</div>
              <div className="text-[11px] font-medium text-[#5B4352] xl:text-xs">Giao 11:30 · Đã gom món</div>
            </div>
          </div>

          {/* Hàng thẻ nổi đáy trên mobile, vị trí tách thoáng không đè chữ trên sm+ */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 sm:mt-0">
            {/* Thẻ nổi 3: Nhãn pill màu xanh "Đã trả +65.000đ" */}
            <div className="relative z-20 inline-flex items-center gap-2.5 rounded-full border border-emerald-200/90 bg-white px-4 py-2.5 shadow-[0_16px_36px_-10px_rgba(5,150,105,0.28)] sm:absolute sm:bottom-0 sm:left-4 sm:-rotate-1 xl:px-5 xl:py-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D1FAE5] text-[#059669] xl:h-7 xl:w-7">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <span className="text-xs font-bold text-[#064E3B] xl:text-sm">Đã trả</span>
              <span className="text-xs font-extrabold text-[#059669] xl:text-sm">+65.000đ</span>
            </div>

            {/* Thẻ nổi 4: Mã QR nhỏ tách thoáng góc dưới phải */}
            <div className="relative z-20 inline-flex items-center gap-3 rounded-2xl border border-pink-100/90 bg-white p-2.5 pr-4 shadow-[0_20px_40px_-14px_rgba(165,0,100,0.26)] sm:absolute sm:bottom-0 sm:right-0 sm:rotate-2 xl:p-3 xl:pr-4.5">
              <div className="rounded-xl border border-pink-100 bg-[#FBF7F9] p-1.5">
                <MiniQRGraphic />
              </div>
              <div className="leading-tight">
                <span className="inline-block rounded-md bg-[#A50064] px-2 py-0.5 text-[10px] font-extrabold text-white xl:text-[11px]">
                  MoMo QR
                </span>
                <div className="mt-1 font-mono text-xs font-extrabold text-[#1F0A16] xl:text-sm">
                  TT042
                </div>
                <div className="text-[10.5px] font-medium text-[#5B4352] xl:text-xs">Quét tự khớp</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Airy White Glass Login Card */}
      <section className="glass-airy mx-auto flex w-full max-w-[520px] flex-col justify-between rounded-[32px] p-7 sm:p-9 lg:col-span-5 lg:max-w-none xl:p-11">
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold tracking-[-0.025em] text-[#1F0A16] sm:text-[28px] xl:text-[30px]">
              Vào quán của bạn
            </h2>
            <p className="text-sm leading-relaxed text-[#5B4352] xl:text-[15px]">
              Nhập tên quán để bắt đầu nhận đơn và khớp tiền hôm nay.
            </p>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleShopSubmit} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="tinting-shop-name"
                className="block text-xs font-bold text-[#1F0A16] xl:text-[13px]"
              >
                Tên cửa hàng / bếp của bạn
              </label>
              <input
                id="tinting-shop-name"
                name="shopName"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="VD: Bếp Nhà Minh, Bánh Cuốn KTX..."
                aria-label="Tên quán"
                className="w-full rounded-2xl border border-[#EADBE3] bg-white px-4.5 py-3.5 text-sm font-medium text-[#1F0A16] placeholder:text-[#9A8290] outline-none transition focus:border-[#A50064] focus:ring-4 focus:ring-pink-100/80 xl:py-4 xl:text-[15px]"
              />
            </div>

            {formError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                {formError}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full !rounded-full !py-3.5 xl:!py-4 xl:!text-[15px] !bg-[#A50064] !bg-none hover:!bg-[#8A0054] disabled:!opacity-65 !shadow-[0_14px_30px_-12px_rgba(165,0,100,0.55)]"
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
              <div className="flex items-center gap-3 text-xs text-[#7B6472]">
                <span className="h-px flex-1 bg-[#EADBE3]" />
                hoặc
                <span className="h-px flex-1 bg-[#EADBE3]" />
              </div>

              <button
                type="button"
                onClick={() => {
                  window.location.href = "/api/auth/facebook/start?basic=1";
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#EADBE3] bg-white px-4 py-3.5 text-xs font-bold text-[#1F0A16] shadow-2xs transition hover:border-blue-200 hover:bg-blue-50/50 xl:text-sm cursor-pointer"
              >
                <Facebook className="h-4 w-4 text-[#1877F2]" />
                Đăng nhập bằng Facebook
              </button>
            </>
          )}
        </div>

        <div className="mt-7 space-y-4 border-t border-[#F1E4EB] pt-5">
          <button
            type="button"
            onClick={onTryDemo}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#EADBE3] bg-white px-4 py-3.5 text-xs font-bold text-[#1F0A16] transition hover:border-pink-200 hover:bg-[#FDF2F8] hover:text-[#A50064] xl:text-sm cursor-pointer"
          >
            Xem thử với dữ liệu mẫu (Bản Demo)
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B4352]">
            <span>Miễn phí · không cần cài app</span>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 font-bold text-[#A50064] transition hover:underline cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Hướng dẫn nhanh
            </button>
          </div>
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
