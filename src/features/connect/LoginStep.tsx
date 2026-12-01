"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Facebook,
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

function maskPhone(phone: string): string {
  return `${phone.slice(0, 3)}x xxx ${phone.slice(-3)}`;
}

/**
 * Màn hình đăng nhập tách bạch 2 luồng:
 * 1. Luồng THẬT: Đăng nhập trực tiếp bằng Facebook OAuth (đọc Fanpage & bình luận thật, mỗi tài khoản có dữ liệu riêng).
 *    Hoặc nhập tên quán + SĐT thật nếu muốn cấu hình hồ sơ quán trước.
 * 2. Luồng DEMO: Tách riêng hoàn toàn để giám khảo / người xem thử nhanh dữ liệu mẫu.
 */
export function LoginStep({
  liveAvailable,
  notice,
  extensionVersion,
  onLoggedIn,
  onTryDemo,
  onOpenGroupGuide,
}: LoginStepProps) {
  const [showShopForm, setShowShopForm] = useState(false);
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");

  const cleanPhone = phone.replace(/\s/g, "");
  const phoneValid = /^0[35789]\d{8}$/.test(cleanPhone);
  const formValid = shopName.trim().length >= 2 && phoneValid;

  return (
    <div className="grid overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-sm md:grid-cols-2">
      <section className="bg-techday-hero relative flex flex-col justify-between p-7 text-white sm:p-9">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Bán hàng trên Fanpage, để Tin Ting lo phần đơn và tiền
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
              <b className="text-white">Đọc bài đăng &amp; bình luận thật</b> từ Fanpage bạn quản lý
              qua Facebook Graph API, tự bóc đúng món &amp; giá theo bài viết của quán.
            </span>
          </li>
          <li className="flex gap-3">
            <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD36E]" />
            <span>
              <b className="text-white">Tách biệt hoàn toàn từng tài khoản</b>: dữ liệu đơn hàng, báo
              cáo và đối soát tiền về thuộc riêng từng chủ quán, không lẫn dữ liệu mẫu.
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
          <h2 className="text-xl font-extrabold text-[#1A0512]">Đăng nhập chủ quán</h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Kết nối Facebook thật để lấy bài bán hàng &amp; bình luận trên Fanpage bạn quản lý.
          </p>

          {notice && (
            <div className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{notice}</span>
              </div>
              {liveAvailable && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = "/api/auth/facebook/start?basic=1";
                  }}
                  className="ml-6 inline-flex items-center gap-1 font-bold text-[#1877F2] hover:underline cursor-pointer"
                >
                  Thử đăng nhập Facebook cơ bản (chưa cần quyền Fanpage) →
                </button>
              )}
            </div>
          )}

          <div className="mt-6 space-y-3">
            {liveAvailable ? (
              <button
                type="button"
                onClick={() => {
                  window.location.href = "/api/auth/facebook/start";
                }}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#1877F2] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#166FE5] cursor-pointer"
              >
                <Facebook className="h-5 w-5" />
                Đăng nhập bằng Facebook thật (Fanpage)
              </button>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                Máy chủ chưa cấu hình <code>FACEBOOK_APP_ID</code> /{" "}
                <code>FACEBOOK_APP_SECRET</code> để bật đăng nhập Facebook thật.
              </div>
            )}

            {onOpenGroupGuide && (
              <button
                type="button"
                onClick={onOpenGroupGuide}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50/70 px-4 py-2.5 text-left text-xs font-bold text-[#6B21A8] transition hover:bg-purple-100/70 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Users className="h-4 w-4 shrink-0 text-[#7E22CE]" />
                  <span>
                    Bán trên Group Facebook (không cần Fanpage)?{" "}
                    <b className="underline">Dùng Tin Ting Extension</b>
                  </span>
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

            <button
              type="button"
              onClick={() => setShowShopForm((v) => !v)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#1A0512] transition hover:border-pink-200 hover:bg-pink-50/40 cursor-pointer"
            >
              <Store className="h-4 w-4 text-[#A50064]" />
              {showShopForm ? "Ẩn biểu mẫu hồ sơ quán" : "Nhập tên quán & SĐT MoMo trước"}
            </button>

            {showShopForm && (
              <form
                className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!formValid) return;
                  onLoggedIn({
                    name: ownerName.trim() || shopName.trim(),
                    phoneMasked: maskPhone(cleanPhone),
                    shopName: shopName.trim(),
                    isReal: true,
                  });
                }}
              >
                <label className="block">
                  <span className="text-xs font-bold text-[#4B5563]">Tên quán của bạn *</span>
                  <input
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="VD: Bánh Cuốn Trà Ổi KTX, Bếp Nhà Minh..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#1A0512] outline-none focus:border-[#A50064]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[#4B5563]">Tên chủ quán</span>
                  <input
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Anh"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#1A0512] outline-none focus:border-[#A50064]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[#4B5563]">Số điện thoại nhận tiền *</span>
                  <input
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#1A0512] outline-none focus:border-[#A50064]"
                  />
                  {!phoneValid && phone.length >= 10 && (
                    <span className="mt-1 block text-xs text-[#DC2626]">
                      Số điện thoại chưa đúng định dạng (10 số bắt đầu bằng 03/05/07/08/09).
                    </span>
                  )}
                </label>
                <Button type="submit" size="md" className="w-full" disabled={!formValid}>
                  Tiếp tục kết nối Facebook
                </Button>
              </form>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
            <span>Chỉ muốn xem thử bằng dữ liệu mẫu?</span>
            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex items-center gap-1 font-bold text-[#A50064] hover:underline cursor-pointer"
            >
              Mở chế độ Demo <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
