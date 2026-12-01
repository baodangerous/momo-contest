"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface GroupSyncGuideModalProps {
  open: boolean;
  onClose: () => void;
  extensionVersion: string | null;
  onUsePasteFallback?: () => void;
}

export function GroupSyncGuideModal({
  open,
  onClose,
  extensionVersion,
  onUsePasteFallback,
}: GroupSyncGuideModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const copyChromeExtensions = () => {
    navigator.clipboard?.writeText("chrome://extensions").catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1A0512]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-sync-guide-title"
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7E22CE] text-white">
              <Users className="h-4 w-4" />
            </span>
            <h2 id="group-sync-guide-title" className="text-base font-extrabold text-[#1A0512]">
              Đồng bộ Group Facebook
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {extensionVersion && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              Đã kết nối Extension v{extensionVersion} · Mở bài Group và bấm icon Tin Ting.
            </div>
          )}

          <ol className="space-y-2.5 text-xs text-[#1A0512]">
            <li className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <span className="flex items-center gap-2.5 font-semibold">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A50064] text-[11px] font-bold text-white">
                  1
                </span>
                Tải &amp; giải nén Extension
              </span>
              <a
                href="/downloads/tinting-extension.zip"
                download="tinting-extension.zip"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#A50064] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#8B0054]"
              >
                <Download className="h-3.5 w-3.5" /> Tải .zip
              </a>
            </li>

            <li className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <span className="flex items-center gap-2.5 font-semibold">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A50064] text-[11px] font-bold text-white">
                  2
                </span>
                Load unpacked tại <code className="font-bold">chrome://extensions</code>
              </span>
              <button
                type="button"
                onClick={copyChromeExtensions}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#4B5563] hover:text-[#A50064] cursor-pointer"
              >
                {copiedUrl ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copiedUrl ? "Đã copy" : "Copy"}
              </button>
            </li>

            <li className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-semibold">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[11px] font-bold text-white">
                3
              </span>
              Mở bài Group → bấm icon Tin Ting → Quét / Real-time
            </li>
          </ol>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            {onUsePasteFallback ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUsePasteFallback();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A50064] hover:underline cursor-pointer"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Dán bài thủ công
              </button>
            ) : (
              <span />
            )}
            <Button size="sm" onClick={onClose}>
              Xong
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
