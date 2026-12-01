"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Puzzle,
  Radio,
  ShieldCheck,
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
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1A0512]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-sync-guide-title"
        className="w-full max-w-xl rounded-3xl bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-pink-100 bg-gradient-to-r from-[#FDF2F8] via-white to-[#F5F3FF] p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#7E22CE] text-white shadow-sm">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="group-sync-guide-title"
                className="text-base font-extrabold text-[#1A0512]"
              >
                Đồng bộ bài đăng trên Group Facebook (Real-Time)
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Đọc bình luận từ mọi Group chung cư, KTX, chợ cư dân &amp; trang cá nhân
              </p>
            </div>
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
          {/* Live Extension Status */}
          {extensionVersion ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="font-extrabold">
                  Tin Ting Extension v{extensionVersion} đã kết nối với tab này!
                </div>
                <p className="mt-0.5 text-emerald-800">
                  Mở bất kỳ bài bán hàng nào trong <b>Group Facebook</b> → bấm biểu tượng{" "}
                  <b>Tin Ting</b> trên thanh Chrome → bật <b>Theo dõi Real-Time</b> hoặc bấm{" "}
                  <b>Quét ngay</b>. Đơn sẽ tự xuất hiện trên Bản đồ 3D &amp; Bếp tức thì!
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl border border-purple-200 bg-purple-50/70 px-4 py-3 text-xs text-purple-950">
              <Puzzle className="mt-0.5 h-4 w-4 shrink-0 text-[#7E22CE]" />
              <div>
                <div className="font-extrabold">
                  Vì sao Group Facebook dùng Tin Ting Extension?
                </div>
                <p className="mt-0.5 leading-relaxed text-purple-900">
                  Meta đã ngừng Facebook Groups API từ v19.0 (chỉ giữ API cho Fanpage).{" "}
                  <b>Tin Ting Extension v2.0</b> giúp bạn đọc trực tiếp bài đăng &amp; bình luận
                  trong <b>bất kỳ Group Facebook nào</b> bạn đang xem — tự lọc trả lời của chủ bài,
                  che SĐT/phòng cục bộ và đồng bộ real-time mỗi 15 giây!
                </p>
              </div>
            </div>
          )}

          {/* 3-Step Quick Install */}
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wide text-[#6B7280]">
              Cài nhanh trong 20 giây (Chrome / Edge / Cốc Cốc / Brave)
            </div>
            <ol className="space-y-2 text-xs text-[#1A0512]">
              <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A50064] text-[11px] font-extrabold text-white">
                  1
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="font-bold">Tải gói Tin Ting Extension v2.0 và giải nén</div>
                  <a
                    href="/downloads/tinting-extension.zip"
                    download="tinting-extension.zip"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#A50064] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#8B0054]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Tin Ting Extension v2.0 (.zip)
                  </a>
                </div>
              </li>

              <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A50064] text-[11px] font-extrabold text-white">
                  2
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="font-bold">
                    Mở trang tiện ích Chrome → bật “Developer mode” → chọn “Load unpacked”
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1A0512]">
                      chrome://extensions
                    </code>
                    <button
                      type="button"
                      onClick={copyChromeExtensions}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4B5563] hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Đã copy
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy địa chỉ
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#6B7280]">
                    Chọn thư mục <code className="font-semibold">extension</code> vừa giải nén, rồi
                    tải lại tab Tin Ting này.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[11px] font-extrabold text-white">
                  3
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">
                    Mở bài bán hàng trong Group Facebook → bấm icon Tin Ting
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#6B7280]">
                    Bấm <b>Quét bài này</b> hoặc gạt công tắc{" "}
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                      <Radio className="h-3 w-3" /> Theo dõi Real-Time (mỗi 15s)
                    </span>
                    . Extension tự hiểu menu của bài Group, bỏ qua phản hồi của Tác giả và ghim đơn
                    ngay lên tab Tin Ting đang mở!
                  </p>
                </div>
              </li>
            </ol>
          </div>

          {/* Privacy note */}
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-[11px] font-semibold text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              An toàn riêng tư: SĐT và số phòng khách được che ngay trên trình duyệt trước khi gửi
              AI phân tích đơn.
            </span>
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            {onUsePasteFallback ? (
              <Button
                variant="outline"
                size="sm"
                icon={<ClipboardPaste className="h-3.5 w-3.5" />}
                onClick={() => {
                  onClose();
                  onUsePasteFallback();
                }}
              >
                Không cài Extension? Copy-Paste nguyên bài Group
              </Button>
            ) : (
              <a
                href="https://www.facebook.com/groups/feed/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1877F2] hover:underline"
              >
                Mở Group Facebook <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <Button size="sm" onClick={onClose}>
              Đã hiểu
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
