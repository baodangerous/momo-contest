"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, Facebook, Link2, LogIn, LogOut, Users } from "lucide-react";
import type { TinTingSession } from "@/features/connect/types";

interface AccountMenuProps {
  session: TinTingSession | null;
  extensionVersion?: string | null;
  onImportPosts: () => void;
  onManageConnections: () => void;
  onOpenGroupGuide?: () => void;
  onLogin: () => void;
  onLogout: () => void;
}

export function AccountMenu({
  session,
  extensionVersion,
  onImportPosts,
  onManageConnections,
  onOpenGroupGuide,
  onLogin,
  onLogout,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#1F0A16] hover:bg-[#FDF2F8] cursor-pointer";

  if (!session) {
    return (
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#EADBE3] bg-white pl-1 pr-3 transition hover:border-pink-200 cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A50064] text-xs font-extrabold text-white">
            CL
          </span>
          <span className="hidden max-w-[140px] truncate text-sm font-bold text-[#1F0A16] sm:inline">
            Bếp Cô Lan
          </span>
          <ChevronDown className="h-4 w-4 text-[#8E7583]" />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-68 rounded-2xl border border-[#F1E4EB] bg-white p-1.5 shadow-[0_16px_40px_-14px_rgba(31,10,22,0.2)]"
          >
            <div className="border-b border-[#F6EEF2] px-3 pb-2 pt-1.5">
              <div className="text-sm font-extrabold text-[#1F0A16]">
                Cơm Tấm Cô Lan
              </div>
              <div className="text-xs text-[#5B4352]">Bản xem thử · dữ liệu mẫu</div>
            </div>
            <div className="pt-1">
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-bold text-[#A50064] hover:bg-[#FDF2F8] cursor-pointer"
                onClick={() => {
                  setOpen(false);
                  onLogin();
                }}
              >
                <LogIn className="h-4 w-4 text-[#A50064]" />
                Đăng nhập quán của bạn
              </button>
              {onOpenGroupGuide && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    setOpen(false);
                    onOpenGroupGuide();
                  }}
                >
                  <Users className="h-4 w-4 text-[#7E22CE]" />
                  <span>
                    Đồng bộ Group Facebook
                    {extensionVersion ? ` (v${extensionVersion})` : ""}
                  </span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  onManageConnections();
                }}
              >
                <Link2 className="h-4 w-4 text-[#A50064]" /> Kết nối Fanpage Facebook
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const facebook = session.connections.find((c) => c.platform === "FACEBOOK");
  const initials = (session.momoUser.shopName || session.momoUser.name)
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join("")
    .toUpperCase();

  const subtitle = /^0\d/.test(session.momoUser.phoneMasked)
    ? `SĐT · ${session.momoUser.phoneMasked}`
    : session.momoUser.phoneMasked;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-[#EADBE3] bg-white pl-1 pr-3 transition hover:border-pink-200 cursor-pointer"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A50064] text-xs font-extrabold text-white">
          {initials || "TT"}
        </span>
        <span className="hidden max-w-[140px] truncate text-sm font-bold text-[#1F0A16] sm:inline">
          {session.momoUser.shopName}
        </span>
        <ChevronDown className="h-4 w-4 text-[#8E7583]" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-68 rounded-2xl border border-[#F1E4EB] bg-white p-1.5 shadow-[0_16px_40px_-14px_rgba(31,10,22,0.2)]"
        >
          <div className="border-b border-slate-100 px-3 pb-2 pt-1.5">
            <div className="text-sm font-extrabold text-[#1A0512]">
              {session.momoUser.shopName}
            </div>
            <div className="text-xs text-[#6B7280]">{subtitle}</div>
            {facebook && (
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#1877F2]">
                <Facebook className="h-3 w-3" /> {facebook.accountName}
                {facebook.mode === "MOCK" ? " (giả lập)" : " · LIVE"}
              </div>
            )}
          </div>
          <div className="pt-1">
            {onOpenGroupGuide && (
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  onOpenGroupGuide();
                }}
              >
                <Users className="h-4 w-4 text-[#7E22CE]" />
                <span>
                  Đồng bộ Group Facebook
                  {extensionVersion ? ` (v${extensionVersion})` : ""}
                </span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                onImportPosts();
              }}
            >
              <Download className="h-4 w-4 text-[#A50064]" /> Import bài Facebook (Cá nhân · Page · Group)
            </button>
            {!facebook && (
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  onManageConnections();
                }}
              >
                <Link2 className="h-4 w-4 text-[#1877F2]" /> Kết nối thêm Facebook OAuth
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
            >
              <LogOut className="h-4 w-4 text-[#6B7280]" /> Đăng xuất / Đổi quán
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
