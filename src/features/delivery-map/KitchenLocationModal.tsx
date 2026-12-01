"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Loader2, MapPin, MousePointerClick, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEscapeToClose } from "@/components/ui/useEscapeToClose";
import type { KitchenPoint } from "./map-locations";

const KitchenLocationPicker = dynamic(() => import("./KitchenLocationPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-xs text-[#6B7280]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A50064]" /> Đang tải bản đồ…
    </div>
  ),
});

type GpsState =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "ok"; accuracyM: number }
  | { kind: "error"; message: string };

interface KitchenLocationModalProps {
  open: boolean;
  shopName: string;
  initial?: KitchenPoint | null;
  /** Lần đầu sau khi đăng nhập: đổi lời chào cho phù hợp */
  firstTime?: boolean;
  onSave: (point: KitchenPoint) => void;
  onClose: () => void;
}

function gpsErrorMessage(err: GeolocationPositionError | null): string {
  if (!err) return "Trình duyệt này không hỗ trợ GPS. Hãy bấm lên bản đồ để chọn vị trí quán.";
  if (err.code === err.PERMISSION_DENIED)
    return "Bạn chưa cho phép truy cập vị trí. Hãy bấm lên bản đồ để chọn vị trí quán.";
  if (err.code === err.TIMEOUT)
    return "Lấy vị trí quá lâu (sóng GPS yếu). Hãy thử lại hoặc bấm lên bản đồ.";
  return "Không xác định được vị trí. Hãy bấm lên bản đồ để chọn vị trí quán.";
}

export function KitchenLocationModal({
  open,
  shopName,
  initial,
  firstTime = false,
  onSave,
  onClose,
}: KitchenLocationModalProps) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(initial ?? null);
  const [source, setSource] = useState<"GPS" | "MAP" | null>(null);
  const [gps, setGps] = useState<GpsState>({ kind: "idle" });

  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (open) {
      setPoint(initial ? { lat: initial.lat, lng: initial.lng } : null);
      setSource(null);
      setGps({ kind: "idle" });
    }
  }, [open, initial]);

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGps({ kind: "error", message: gpsErrorMessage(null) });
      return;
    }
    setGps({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSource("GPS");
        setGps({ kind: "ok", accuracyM: Math.round(pos.coords.accuracy) });
      },
      (err) => setGps({ kind: "error", message: gpsErrorMessage(err) }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }
    );
  }, []);

  const handlePick = useCallback((p: { lat: number; lng: number }) => {
    setPoint(p);
    setSource("MAP");
  }, []);

  if (!open) return null;

  const handleSave = () => {
    if (!point) return;
    onSave({
      lat: point.lat,
      lng: point.lng,
      name: shopName,
      addressHint: source === "GPS" ? "Vị trí quán (GPS)" : "Vị trí quán (chọn trên bản đồ)",
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kitchen-location-title"
    >
      <div className="flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink-50 text-[#A50064]">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h2 id="kitchen-location-title" className="text-base font-bold text-[#1A0512]">
                {firstTime ? `Quán “${shopName}” ở đâu?` : "Đặt vị trí quán"}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                Bản đồ giao hàng và lộ trình sẽ tính từ đúng chỗ này. Vị trí chỉ lưu trên trình duyệt của bạn.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-5 pt-4">
          <Button
            className="w-full"
            onClick={locate}
            disabled={gps.kind === "locating"}
            icon={
              gps.kind === "locating" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Crosshair className="h-4 w-4" />
              )
            }
          >
            {gps.kind === "locating" ? "Đang lấy vị trí…" : "Dùng vị trí hiện tại (GPS)"}
          </Button>

          {gps.kind === "ok" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              Đã lấy vị trí, sai số khoảng {gps.accuracyM} m. Nếu ghim chưa đúng cửa quán, kéo ghim hoặc bấm lại trên bản đồ.
            </div>
          )}
          {gps.kind === "error" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {gps.message}
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <MousePointerClick className="h-3.5 w-3.5 text-[#A50064]" />
            Hoặc bấm lên bản đồ để đặt ghim, kéo ghim để chỉnh cho đúng.
          </div>
        </div>

        <div className="mx-5 mt-2 h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 sm:h-[320px]">
          <KitchenLocationPicker value={point} onPick={handlePick} />
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="truncate text-[11px] text-[#9CA3AF]">
            {point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "Chưa chọn vị trí"}
          </span>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Để sau
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!point}>
              Lưu vị trí quán
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
