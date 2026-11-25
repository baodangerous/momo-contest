"use client";

import React, { useState } from "react";
import { CheckCircle2, EyeOff, Flame, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { maskForDisplay } from "@/lib/privacy";

interface EphemeralDeliveryPassProps {
  orderId: string;
  orderCode: string;
}

export function EphemeralDeliveryPass({
  orderId,
  orderCode,
}: EphemeralDeliveryPassProps) {
  const [room, setRoom] = useState("S2 - P.1204");
  const [phone, setPhone] = useState("0912345678");
  const [note, setNote] = useState("Treo tay nắm cửa giúp mình");
  const [status, setStatus] = useState<"EDIT" | "LOCKED" | "PURGED">("EDIT");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_delivery",
          orderId,
          roomNumber: room,
          phoneNumber: phone,
          deliveryNote: note,
        }),
      });
      setStatus("LOCKED");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDelivered = async () => {
    setSaving(true);
    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_delivered",
          orderId,
        }),
      });
      setStatus("PURGED");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-emerald-200/80">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-[#10B981]">
            <EyeOff className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#111827]">
              Thẻ giao hàng ẩn danh
            </h4>
            <p className="text-[11px] text-[#6B7280]">
              Tự hủy sau khi giao • Không lộ trên nhóm chat
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#10B981] border border-emerald-200">
          Ephemeral Pass
        </span>
      </div>

      {status === "PURGED" ? (
        <div className="rounded-xl bg-slate-100 p-3.5 text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <Flame className="h-4 w-4 text-[#A50064]" />
            Đơn {orderCode} đã giao — Dữ liệu phòng & SĐT đã tự hủy!
          </div>
          <p className="text-[11px] text-[#6B7280]">
            Bảng <code className="font-mono">ephemeral_delivery_info</code> đã
            xóa trắng phòng & SĐT.
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStatus("EDIT")}
          >
            Thử lại
          </Button>
        </div>
      ) : status === "LOCKED" ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">Phòng (chỉ shipper thấy):</span>
              <span className="font-bold text-[#111827]">
                {maskForDisplay(room, "room")} (Đã mã hóa)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">SĐT ẩn danh:</span>
              <span className="font-bold text-[#111827]">
                {maskForDisplay(phone, "phone")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">Tự hủy sau:</span>
              <span className="font-semibold text-[#10B981]">
                Khi xác nhận Đã giao (tối đa 2h)
              </span>
            </div>
          </div>
          <Button
            variant="success"
            size="sm"
            className="w-full"
            loading={saving}
            icon={<CheckCircle2 className="h-4 w-4" />}
            onClick={handleMarkDelivered}
          >
            Mô phỏng Đã nhận hàng → Tự hủy SĐT & số phòng
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Số phòng (VD: S2-1204)"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064] focus:bg-white"
              required
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Số điện thoại"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064] focus:bg-white"
              required
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú giao hàng..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064] focus:bg-white"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="w-full"
            loading={saving}
            icon={<Lock className="h-3.5 w-3.5" />}
          >
            Tạo Thẻ giao hàng tự hủy
          </Button>
          <div className="flex items-center justify-center gap-1 text-[11px] text-[#6B7280]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
            Chỉ hiển thị cho người giao trong 2 giờ, tự xóa khi hoàn tất
          </div>
        </form>
      )}
    </Card>
  );
}

