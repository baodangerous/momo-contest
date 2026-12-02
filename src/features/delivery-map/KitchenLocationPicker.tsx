"use client";

import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
/** Trung tâm TP.HCM: chỗ bắt đầu khi chưa có vị trí nào */
const DEFAULT_CENTER: [number, number] = [106.7009, 10.7769];

interface KitchenLocationPickerProps {
  value: { lat: number; lng: number } | null;
  onPick: (point: { lat: number; lng: number }) => void;
}

function createPinElement(): HTMLDivElement {
  const el = document.createElement("div");
  el.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:grab;">
      <div style="width:34px;height:34px;border-radius:9999px;background:linear-gradient(135deg,#4D042D,#A50064);border:3px solid #fff;box-shadow:0 6px 16px rgba(77,4,45,0.4);display:flex;align-items:center;justify-content:center;font-size:16px;">🏠</div>
      <div style="width:3px;height:10px;background:#4D042D;border-radius:2px;margin-top:-1px;"></div>
    </div>`;
  return el;
}

/** Bản đồ 2D nhỏ để chọn vị trí quán: bấm để đặt ghim, kéo ghim để chỉnh */
export default function KitchenLocationPicker({ value, onPick }: KitchenLocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl("/maplibre-gl-worker.js");
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URL,
        center: value ? [value.lng, value.lat] : DEFAULT_CENTER,
        zoom: value ? 16 : 11.5,
        attributionControl: { compact: true },
      });
    } catch {
      setMapError(true);
      return;
    }
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("click", (e) => onPickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Chỉ khởi tạo một lần; vị trí cập nhật ở effect bên dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đồng bộ ghim với giá trị hiện tại (từ GPS hoặc từ cú bấm)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = new maplibregl.Marker({ element: createPinElement(), anchor: "bottom", draggable: true })
        .setLngLat([value.lng, value.lat])
        .addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLngLat();
        onPickRef.current({ lat: p.lat, lng: p.lng });
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([value.lng, value.lat]);
    }
    const center = map.getCenter();
    const far = Math.abs(center.lat - value.lat) > 0.004 || Math.abs(center.lng - value.lng) > 0.004;
    if (far || map.getZoom() < 14) {
      map.flyTo({ center: [value.lng, value.lat], zoom: Math.max(map.getZoom(), 16), duration: 900 });
    }
  }, [value]);

  if (mapError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50 px-6 text-center text-xs text-[#6B7280]">
        <p className="font-semibold text-[#1A0512]">Trình duyệt chưa hỗ trợ bản đồ WebGL</p>
        <p className="mt-1">Bạn vẫn có thể bấm nút &ldquo;Dùng vị trí hiện tại (GPS)&rdquo; ở trên hoặc bấm &ldquo;Để sau&rdquo; để dùng tiếp bình thường.</p>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full" />;
}
