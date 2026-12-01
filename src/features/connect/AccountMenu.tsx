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

  if (!session) {
    return (
      <button
        type="button"
        onClick={onLogin}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#A50064] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7A0047] cursor-pointer"
      >
        <LogIn className="h-3.5 w-3.5" /> Đăng nhập
      </button>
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

  const item =
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#1A0512] hover:bg-pink-50 cursor-pointer";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 hover:border-pink-200 cursor-pointer"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#A50064] text-[11px] font-extrabold text-white">
          {initials || "TT"}
        </span>
        <span className="hidden max-w-[125px] truncate text-xs font-bold text-[#1A0512] sm:inline">
          {session.momoUser.shopName}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-68 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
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
                if (facebook) onImportPosts();
                else onManageConnections();
              }}
            >
              {facebook ? (
                <>
                  <Download className="h-4 w-4 text-[#A50064]" /> Chọn bài Fanpage lên đơn
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 text-[#A50064]" /> Kết nối thêm Fanpage Facebook
                </>
              )}
            </button>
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
