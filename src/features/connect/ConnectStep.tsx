"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Facebook,
  FileText,
  Instagram,
  MessageCircle,
  Music2,
  Puzzle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MOCK_FACEBOOK_ACCOUNT } from "@/lib/mock-facebook";
import type { SocialConnection, SocialPlatform } from "@/features/connect/types";

interface ConnectStepProps {
  connections: SocialConnection[];
  liveAvailable: boolean;
  notice?: string | null;
  onConnected: (connection: SocialConnection) => void;
  onContinue: () => void;
}

const PLATFORMS: Array<{
  id: SocialPlatform;
  name: string;
  hint: string;
  icon: React.ReactNode;
  tint: string;
  available: boolean;
}> = [
  {
    id: "FACEBOOK",
    name: "Facebook",
    hint: "Trang & nhóm bạn đăng bán",
    icon: <Facebook className="h-6 w-6" />,
    tint: "bg-[#1877F2] text-white",
    available: true,
  },
  {
    id: "ZALO",
    name: "Zalo",
    hint: "Nhóm chat cư dân, KTX",
    icon: <MessageCircle className="h-6 w-6" />,
    tint: "bg-[#0068FF] text-white",
    available: false,
  },
  {
    id: "INSTAGRAM",
    name: "Instagram",
    hint: "Bài đăng & bình luận",
    icon: <Instagram className="h-6 w-6" />,
    tint: "bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white",
    available: false,
  },
  {
    id: "TIKTOK",
    name: "TikTok",
    hint: "Video bán hàng",
    icon: <Music2 className="h-6 w-6" />,
    tint: "bg-[#111827] text-white",
    available: false,
  },
];

export function ConnectStep({
  connections,
  liveAvailable,
  notice,
  onConnected,
  onContinue,
}: ConnectStepProps) {
  const [consentOpen, setConsentOpen] = useState(false);
  const facebook = connections.find((c) => c.platform === "FACEBOOK");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#1A0512]">
          Kết nối nơi bạn đăng bán
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">Chỉ đọc bài viết và bình luận để tạo đơn.</p>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {notice}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {PLATFORMS.map((p) => {
          const connected = p.id === "FACEBOOK" ? facebook : undefined;
          return (
            <div
              key={p.id}
              className={`flex items-center gap-4 rounded-2xl border bg-white p-4 ${
                connected ? "border-[#10B981]/50" : "border-slate-200"
              } ${p.available ? "" : "opacity-60"}`}
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${p.tint}`}>
                {p.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-extrabold text-[#1A0512]">{p.name}</div>
                <div className="truncate text-xs text-[#6B7280]">
                  {connected ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#059669]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {connected.accountName}
                      {connected.mode === "MOCK" ? " · giả lập" : ""}
                    </span>
                  ) : (
                    p.hint
                  )}
                </div>
              </div>
              {p.available ? (
                connected ? (
                  <Button size="sm" variant="outline" onClick={onContinue}>
                    Chọn bài viết
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setConsentOpen(true)}>
                    Kết nối
                  </Button>
                )
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">
                  Sắp có
                </span>
              )}
            </div>
          );
        })}
      </div>

      {facebook && (
        <div className="flex justify-end">
          <Button size="lg" onClick={onContinue} icon={<ArrowRight className="h-4 w-4" />}>
            Tiếp tục: chọn bài viết
          </Button>
        </div>
      )}

      {consentOpen && (
        <FacebookConsentModal
          liveAvailable={liveAvailable}
          onClose={() => setConsentOpen(false)}
          onUseMock={() => {
            setConsentOpen(false);
            onConnected({
              platform: "FACEBOOK",
              accountName: MOCK_FACEBOOK_ACCOUNT.name,
              mode: "MOCK",
              connectedAt: new Date().toISOString(),
            });
          }}
        />
      )}
    </div>
  );
}

function FacebookConsentModal({
  liveAvailable,
  onClose,
  onUseMock,
}: {
  liveAvailable: boolean;
  onClose: () => void;
  onUseMock: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0512]/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fb-consent-title"
        className="w-full max-w-md rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1877F2] text-white">
              <Facebook className="h-5 w-5" />
            </span>
            <div>
              <h2 id="fb-consent-title" className="text-base font-extrabold text-[#1A0512]">
                Cho phép Tin Ting đọc bài bán hàng
              </h2>
              <p className="text-xs text-[#6B7280]">Bạn có thể ngắt kết nối bất cứ lúc nào.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="space-y-3 p-5 text-sm">
          <li className="flex gap-3">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#1877F2]" />
            <span>
              <b>Bài viết và bình luận trên Trang</b> bạn quản lý (đọc qua Facebook Graph API).
            </span>
          </li>
          <li className="flex gap-3">
            <Puzzle className="mt-0.5 h-4 w-4 shrink-0 text-[#A50064]" />
            <span>
              <b>Bài trong nhóm</b>: Facebook không cho ứng dụng đọc nhóm, nên Tin Ting đồng bộ qua{" "}
              <b>tiện ích Chrome</b> khi bạn mở bài trong nhóm.
            </span>
          </li>
          <li className="flex gap-3">
            <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[#6B7280]" />
            <span className="text-[#4B5563]">Không đăng bài, không nhắn tin, không xem tin nhắn riêng.</span>
          </li>
        </ul>

        <div className="space-y-2 border-t border-slate-100 p-5">
          <Button className="w-full" onClick={onUseMock}>
            Tiếp tục với tài khoản mẫu “{MOCK_FACEBOOK_ACCOUNT.name}”
          </Button>
          {liveAvailable ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                window.location.href = "/api/auth/facebook/start";
              }}
            >
              Đăng nhập Facebook thật
            </Button>
          ) : (
            <p className="text-center text-[11px] text-[#6B7280]">
              Dữ liệu mẫu: 8 bài viết hư cấu trên 1 Trang và 3 nhóm. Đăng nhập Facebook thật sẽ bật
              khi máy chủ có cấu hình Meta App.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
