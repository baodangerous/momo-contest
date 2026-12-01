"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  QrCode,
  Sparkles,
  Store,
  Truck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";

interface GuideStep {
  icon: React.ReactNode;
  title: string;
  body: string;
  points: string[];
}

const STEPS: GuideStep[] = [
  {
    icon: <Store className="h-6 w-6" />,
    title: "Vào quán của bạn",
    body: "Nhập tên quán rồi bấm “Bắt đầu ngay”. Không cần mật khẩu, mỗi quán có dữ liệu riêng.",
    points: ["Muốn xem trước với dữ liệu mẫu: bấm “Mở bản Demo”."],
  },
  {
    icon: <MapPin className="h-6 w-6" />,
    title: "Đặt vị trí quán",
    body: "Cho phép GPS để Tin Ting lấy đúng vị trí quán. Không lấy được thì bấm lên bản đồ để đặt ghim.",
    points: ["Bản đồ giao hàng và lộ trình sẽ tính từ quán.", "Đổi lại bất cứ lúc nào bằng nút “Vị trí quán” ở tab Bản đồ."],
  },
  {
    icon: <Sparkles className="h-6 w-6" />,
    title: "Thêm đơn, AI lên đơn",
    body: "Bấm “Thêm đơn” (tab Đơn hàng, hoặc nút + trên điện thoại): dán bình luận, ảnh chụp nhóm chat hoặc file ghi âm. AI tách thành từng đơn có món, giá, điểm giao.",
    points: ["SĐT, số phòng của khách được che trước khi gửi AI.", "Món chưa rõ sẽ hiện màu vàng để bạn chọn nhanh."],
  },
  {
    icon: <QrCode className="h-6 w-6" />,
    title: "Thu tiền, tự khớp",
    body: "Bấm “Gửi QR” để gửi QR MoMo (hoặc VietQR ngân hàng) có sẵn số tiền và mã đơn. Tiền về được tự khớp đúng đơn: Đã trả, Thiếu tiền hay Chưa rõ đơn.",
    points: ["“Nhắc tất cả” soạn sẵn tin nhắc khách chưa trả.", "Không tin ảnh chụp bill: chỉ đổi trạng thái khi tiền thật về."],
  },
  {
    icon: <Truck className="h-6 w-6" />,
    title: "Đi giao & hỏi trợ lý",
    body: "Tab Bản đồ gom đơn theo điểm giao, bấm “Tối ưu tuyến” để đi điểm gần trước. Lạc chỗ thì bấm “Về vị trí quán”.",
    points: ["Bấm nút ✦ “Hỏi Tin Ting” ở góc phải: “Còn ai chưa trả?”, “Doanh thu 14 ngày thế nào?”…", "Trên điện thoại: thanh tab ở dưới đáy, nút + ở giữa để thêm đơn."],
  },
];

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  onTryDemo: () => void;
}

export function QuickGuideModal({ open, onClose, onStart, onTryDemo }: QuickGuideModalProps) {
  const [step, setStep] = useState(0);
  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setStep((s) => Math.min(STEPS.length - 1, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-3xl">
        <div className="bg-techday-hero relative px-6 pb-6 pt-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-pink-100/90">
              Hướng dẫn nhanh · Bước {step + 1}/{STEPS.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn"
              className="rounded-lg p-1 text-pink-100 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-[#FFD36E]">
              {current.icon}
            </span>
            <h2 id="quick-guide-title" className="text-xl font-bold leading-tight">
              {current.title}
            </h2>
          </div>
        </div>

        <div className="min-h-[190px] px-6 pt-5">
          <p className="text-sm leading-relaxed text-[#374151]">{current.body}</p>
          <ul className="mt-3 space-y-1.5">
            {current.points.map((p) => (
              <li key={p} className="flex gap-2 text-[13px] leading-relaxed text-[#6B7280]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A50064]" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-center gap-1.5 pb-1 pt-3">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(i)}
              aria-label={`Bước ${i + 1}: ${s.title}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                i === step ? "w-6 bg-[#A50064]" : "w-2 bg-slate-200 hover:bg-pink-200"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 px-6 py-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            icon={<ArrowLeft className="h-4 w-4" />}
          >
            Trước
          </Button>
          {isLast ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onTryDemo}>
                Mở bản Demo
              </Button>
              <Button size="sm" onClick={onStart}>
                Bắt đầu ngay
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setStep((s) => s + 1)}>
              Tiếp <ArrowRight className="ml-1 inline h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
