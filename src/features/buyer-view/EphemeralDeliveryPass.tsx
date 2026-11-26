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

const DROP_OFF_SUGGESTIONS = [
  "Sảnh tòa nhà",
  "Rào cổng KTX",
  "Cổng bảo vệ",
  "Lễ tân trệt",
  "Tận cửa phòng",
];

export function EphemeralDeliveryPass({
  orderId,
  orderCode,
}: EphemeralDeliveryPassProps) {
  const [dropOffPoint, setDropOffPoint] = useState("Rào cổng sau Khu B");
  const [unitDetail, setUnitDetail] = useState("Tầng 4 - P.405 (hoặc Căn 1204)");
  const [phone, setPhone] = useState("0912345678");
  const [note, setNote] = useState("Tới rào cổng gọi mình xuống lấy ngay");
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
          roomNumber: `${dropOffPoint} • ${unitDetail}`,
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
            <h4 className="text-sm font-bold text-[#1A0512]">
              Thẻ giao hàng ẩn danh (Linh hoạt mọi chỗ ở)
            </h4>
            <p className="text-[11px] text-[#6B7280]">
              Rào cổng, sảnh, tầng/phòng &amp; SĐT tự hủy sau khi giao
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
            Đơn {orderCode} đã giao — Địa chỉ chi tiết &amp; SĐT đã tự hủy!
          </div>
          <p className="text-[11px] text-[#6B7280]">
            Bảng <code className="font-mono">ephemeral_delivery_info</code> đã
            xóa trắng tầng/phòng, ghi chú rào cổng &amp; SĐT.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setStatus("EDIT")}>
            Thử lại
          </Button>
        </div>
      ) : status === "LOCKED" ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">Điểm nhận (Rào / Sảnh):</span>
              <span className="font-bold text-[#1A0512]">{dropOffPoint}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">Tầng / Phòng (ẩn danh):</span>
              <span className="font-bold text-[#1A0512]">
                {maskForDisplay(unitDetail, "room")} (Đã mã hóa)
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">SĐT ẩn danh:</span>
              <span className="font-bold text-[#1A0512]">
                {maskForDisplay(phone, "phone")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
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
            Mô phỏng Đã nhận hàng → Tự hủy địa chỉ &amp; SĐT
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-2.5">
          {/* Quick drop-off chips for diverse residences */}
          <div className="flex flex-wrap gap-1">
            {DROP_OFF_SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setDropOffPoint(chip)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold border transition cursor-pointer ${
                  dropOffPoint === chip
                    ? "bg-[#A50064] text-white border-[#A50064]"
                    : "bg-slate-50 text-[#6B7280] border-slate-200 hover:text-[#1A0512]"
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          <input
            value={dropOffPoint}
            onChange={(e) => setDropOffPoint(e.target.value)}
            placeholder="Điểm nhận (VD: Rào cổng sau Khu B, Sảnh S2, Cổng bảo vệ...)"
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064] focus:bg-white"
            required
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              value={unitDetail}
              onChange={(e) => setUnitDetail(e.target.value)}
              placeholder="Tầng / Lầu / Số phòng / Hẻm (tùy chỗ ở)"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064] focus:bg-white"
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
            placeholder="Ghi chú giao nhận (VD: Treo rào cổng 2, gửi lễ tân, gọi khi tới)..."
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
