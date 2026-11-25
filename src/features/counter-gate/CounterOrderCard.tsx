"use client";

import React from "react";
import { AlertOctagon, CheckCircle2, Clock, Volume2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { QRCard } from "@/components/ui/QRCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatVND, formatVNDShort } from "@/lib/core-engine";
import { COUNTER_SELLER } from "@/lib/demo-data";
import type { Order } from "@/types/khop";

interface CounterOrderCardProps {
  order: Order;
  secondsLeft: number;
  qrTamperAlert: boolean;
  lastTTS: string | null;
  busyAction: string | null;
  onTestFullPayment: () => void;
  onTestShortfall: () => void;
  onSimulateQRTamper: () => void;
}

export function CounterOrderCard({
  order,
  secondsLeft,
  qrTamperAlert,
  lastTTS,
  busyAction,
  onTestFullPayment,
  onTestShortfall,
  onSimulateQRTamper,
}: CounterOrderCardProps) {
  const isPaid = order.status === "PAID" || order.status === "OVERPAID";
  const isShortfall = order.status === "PARTIAL";
  const shortfall = Math.max(0, order.totalAmount - order.paidAmount);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className={`rounded-2xl border-2 p-4 transition-all duration-300 ${
        isShortfall || qrTamperAlert
          ? "border-[#EF4444] bg-red-50/60 animate-shake animate-pulse-danger"
          : isPaid
            ? "border-[#10B981] bg-emerald-50/50 animate-match-pop"
            : "border-slate-200 bg-white"
      }`}
    >
      {qrTamperAlert && (
        <div className="mb-3 flex items-start gap-2.5 rounded-xl bg-[#EF4444] p-3 text-white shadow-md">
          <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-extrabold uppercase">
              Cảnh báo tráo QR gửi chủ quán!
            </div>
            <p className="mt-0.5 text-red-50">
              Đơn {order.orderCode} ({order.buildingOrTable}) đã quá 3 phút
              không có tiền về tài khoản. Kiểm tra ngay mã QR dán tại quầy!
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-start">
        <div className="space-y-3 md:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-[#A50064] px-2.5 py-1 font-mono text-sm font-extrabold text-white">
                {order.orderCode}
              </span>
              <span className="text-base font-extrabold text-[#111827]">
                {order.buildingOrTable}
              </span>
            </div>
            <StatusBadge
              status={order.status}
              shortfallText={
                isShortfall ? `Thiếu ${formatVNDShort(shortfall)}` : undefined
              }
            />
          </div>

          <div className="space-y-1.5 rounded-xl bg-white/90 border border-slate-200/80 p-3">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-sm"
              >
                <span>
                  <b className="text-[#A50064]">{item.qty}x</b> {item.name}
                </span>
                <span className="font-bold">
                  {formatVND(item.qty * item.unitPrice)}
                </span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
              <span className="text-xs font-semibold text-[#6B7280]">
                Tổng đơn
              </span>
              <span className="text-lg font-extrabold text-[#A50064]">
                {formatVND(order.totalAmount)}
              </span>
            </div>
          </div>

          {!isPaid && (
            <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-[#A50064]" />
                Giám sát tráo QR (3 phút)
              </span>
              <span
                className={`font-mono font-extrabold ${
                  secondsLeft <= 30 ? "text-[#EF4444]" : "text-[#111827]"
                }`}
              >
                0{mins}:{secs}
              </span>
            </div>
          )}

          {lastTTS && (
            <div className="flex items-center gap-2 rounded-xl bg-[#EAF5FB] border border-blue-200 px-3 py-2 text-xs font-bold text-[#1E3A8A]">
              <Volume2 className="h-4 w-4 shrink-0 text-[#3F8FED]" />
              <span>Loa TTS (Ẩn tên khách): &ldquo;{lastTTS}&rdquo;</span>
            </div>
          )}

          {/* 3 Quick Audio Feedback Test Buttons */}
          <div className="grid grid-cols-1 gap-2 pt-1">
            <Button
              variant="success"
              size="sm"
              loading={busyAction === "FULL"}
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={onTestFullPayment}
            >
              Khách trả đủ {formatVNDShort(order.totalAmount)} (Loa báo xanh)
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busyAction === "SHORT"}
              icon={<XCircle className="h-4 w-4" />}
              onClick={onTestShortfall}
            >
              Khách chuyển thiếu 15k (Loa hú còi + Nháy đỏ)
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<AlertOctagon className="h-4 w-4 text-[#EF4444]" />}
              onClick={onSimulateQRTamper}
            >
              Giả lập QR bị tráo (3 phút không về)
            </Button>
          </div>
        </div>

        <div className="md:col-span-5">
          <QRCard
            bankCode={COUNTER_SELLER.bankCode}
            accountNo={COUNTER_SELLER.accountNo}
            accountName={COUNTER_SELLER.accountName}
            amount={order.totalAmount}
            orderCode={order.orderCode}
            compact
          />
        </div>
      </div>
    </div>
  );
}

