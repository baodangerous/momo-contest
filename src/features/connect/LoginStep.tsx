"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Facebook,
  Loader2,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MomoUser } from "@/features/connect/types";

interface LoginStepProps {
  liveAvailable: boolean;
  notice?: string | null;
  extensionVersion?: string | null;
  onLoggedIn: (user: MomoUser) => void;
  onTryDemo: () => void;
  onOpenGroupGuide?: () => void;
}

/**
 * Màn hình đăng nhập đơn giản 1 bước — MỌI người dùng đều vào bán hàng thật được ngay:
 * 1. Đăng nhập chủ quán (3 giây): chỉ cần nhập Tên quán (SĐT tùy chọn) → vào thẳng không gian riêng,
 *    dùng ngay cho Group Facebook (Extension / Copy-Paste), Zalo, ảnh chụp, Bản đồ 3D & VietQR.
 * 2. Hoặc kết nối trực tiếp Facebook Fanpage (OAuth Graph API) nếu có Fanpage & quyền test Meta App.
 * 3. Hoặc 1 nút "Xem nhanh bản Demo" có sẵn dữ liệu mẫu để trải nghiệm ngay.
 */
export function LoginStep({
  liveAvailable,
  notice,
  extensionVersion,
  onLoggedIn,
  onTryDemo,
  onOpenGroupGuide,
}: LoginStepProps) {
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const cleanPhone = phone.replace(/\s/g, "");
  const phoneValid = cleanPhone.length === 0 || /^0[35789]\d{8}$/.test(cleanPhone);
  const formValid = shopName.trim().length >= 2 && phoneValid;

  const handleShopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValid || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/auth/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: shopName.trim(),
          phone: cleanPhone || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.shop) {
        setFormError(data.error || "Không tạo được phiên quán, vui lòng thử lại.");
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
      setFormError("Lỗi kết nối máy chủ, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-sm md:grid-cols-2">
      <section className="bg-techday-hero relative flex flex-col justify-between p-7 text-white sm:p-9">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Bán đồ ăn trên Group &amp; Fanpage, để Tin Ting lo đơn và tiền
          </h1>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/20 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cover-hero.jpg"
              alt="Tin Ting — Gom đơn món ăn & khớp tiền tự động"
              className="h-40 w-full object-cover sm:h-44"
            />
          </div>
        </div>
        <ul className="mt-5 space-y-3.5 text-sm text-pink-50">
          <li className="flex gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Dùng được cho mọi kênh bán hàng</b>: đồng bộ Group Facebook
              real-time (Extension), Fanpage Facebook, hoặc dán nhanh bài + bình luận để AI tự hiểu
              thực đơn &amp; giá.
            </span>
          </li>
          <li className="flex gap-3">
            <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Tách riêng dữ liệu từng chủ quán</b>: đơn hàng, bản đồ giao
              3D, mã VietQR và báo cáo cuối ngày thuộc riêng quán của bạn, không lẫn đơn mẫu.
            </span>
          </li>
          <li className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Ẩn SĐT &amp; số phòng khách</b> trước khi gửi AI phân tích
              đơn, tự xóa sau khi giao xong.
            </span>
          </li>
        </ul>
      </section>

      <section className="flex flex-col justify-between p-7 sm:p-9">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            <Store className="h-3.5 w-3.5" />
            Ai cũng đăng nhập &amp; dùng được ngay trong 3 giây
          </div>
          <h2 className="mt-2.5 text-xl font-extrabold text-[#1A0512]">
            Bắt đầu với quán của bạn
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Nhập tên quán để mở bảng đơn riêng — hỗ trợ ngay Group Facebook, Zalo, Copy-Paste, ảnh
            chụp &amp; VietQR.
          </p>

          {notice && (
            <div className="mt-3.5 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{notice}</span>
              </div>
            </div>
          )}

          {/* Bước đăng nhập chính: mở cho mọi người dùng */}
          <form onSubmit={handleShopSubmit} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-xs font-bold text-[#4B5563]">Tên quán / Người bán *</span>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="VD: Bếp Nhà Minh, Bánh Cuốn KTX, Tiệm Hải Sản..."
                autoFocus
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#1A0512] outline-none transition focus:border-[#A50064] focus:ring-2 focus:ring-pink-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-[#4B5563]">
                Số điện thoại nhận tiền <span className="font-normal text-[#9CA3AF]">(tùy chọn)</span>
              </span>
              <input
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx (có thể cấu hình ngân hàng sau)"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#1A0512] outline-none transition focus:border-[#A50064] focus:ring-2 focus:ring-pink-100"
              />
              {!phoneValid && cleanPhone.length >= 9 && (
                <span className="mt-1 block text-xs text-[#DC2626]">
                  Số điện thoại cần đủ 10 số bắt đầu bằng 03/05/07/08/09 (hoặc để trống).
                </span>
              )}
            </label>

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
              {submitting ? "Đang mở quán của bạn..." : "Vào bảng đơn của quán ngay"}
            </Button>
          </form>

          {/* Divider */}
          <div className="my-4 flex items-center gap-3 text-[11px] font-semibold text-[#9CA3AF]">
            <span className="h-px flex-1 bg-slate-200" />
            hoặc kết nối trực tiếp
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-2.5">
            {onOpenGroupGuide && (
              <button
                type="button"
                onClick={onOpenGroupGuide}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-[#6B21A8] transition hover:bg-purple-100/70 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Users className="h-4 w-4 shrink-0 text-[#7E22CE]" />
                  <span>Đồng bộ Group Facebook Real-Time (Extension)</span>
                </span>
                {extensionVersion ? (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    v{extensionVersion} LIVE
                  </span>
                ) : (
                  <Puzzle className="h-4 w-4 shrink-0 text-[#7E22CE]" />
                )}
              </button>
            )}

            {liveAvailable && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = "/api/auth/facebook/start";
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1877F2]/30 bg-[#EFF6FF] px-4 py-2.5 text-xs font-bold text-[#1877F2] transition hover:bg-[#DBEAFE] cursor-pointer"
                >
                  <Facebook className="h-4 w-4" />
                  Đăng nhập Facebook Fanpage (Graph API)
                </button>
                <p className="text-center text-[10.5px] text-[#9CA3AF]">
                  Dành cho chủ Fanpage đã được cấp quyền test trên Meta App · người dùng khác dùng
                  đăng nhập chủ quán ở trên.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-3.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
            <span>Muốn xem thử nhanh toàn bộ tính năng?</span>
            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex items-center gap-1 font-extrabold text-[#A50064] hover:underline cursor-pointer"
            >
              Mở bản Demo <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
