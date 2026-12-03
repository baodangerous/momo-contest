"use client";

import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Bike, Box, Compass, Info, Minus, Plus, RotateCw, ShieldCheck, Store } from "lucide-react";
import { KITCHEN_LOCATION, haversineKm, type GeoPoint, type KitchenPoint } from "./map-locations";
import { buildBuildingModel, partsToFeatures } from "./building-models";
import { styleOsmBuildingsAsFloors } from "./osm-buildings";
import type { Order } from "@/types/khop";

export interface DeliveryHubCluster {
  id: string;
  name: string;
  location: GeoPoint;
  orders: Order[];
  totalPortions: number;
  unpaidCount: number;
  paidCount: number;
  ambiguousCount: number;
  unpaidAmount: number;
  totalAmount: number;
  earliestDeliveryTime?: string;
  status: "PAID" | "UNPAID" | "AMBIGUOUS";
}

interface LeafletDeliveryMapProps {
  hubs: DeliveryHubCluster[];
  selectedHubId: string | null;
  onSelectHub: (hubId: string) => void;
  optimized: boolean;
  shipperActive: boolean;
  kitchenName?: string;
  /** Vị trí quán của người bán (mặc định: Bếp mẫu của bản Demo) */
  kitchen?: KitchenPoint;
  /** Điểm giao đang là vị trí ước lượng quanh quán (chưa có địa chỉ thật) */
  approximateHubs?: boolean;
  isLiveMode?: boolean;
  onRouteMetrics?: (metrics: {
    distanceKm: number;
    durationMin: number;
    source: "OSRM" | "ESTIMATE";
  }) => void;
}

const OPENFREEMAP_3D_STYLE = "https://tiles.openfreemap.org/styles/liberty";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hubColor(status: DeliveryHubCluster["status"]): {
  bg: string;
  ring: string;
  badgeBg: string;
  badgeText: string;
} {
  if (status === "PAID") {
    return {
      bg: "#10B981",
      ring: "rgba(16,185,129,0.32)",
      badgeBg: "#ECFDF5",
      badgeText: "#047857",
    };
  }
  if (status === "AMBIGUOUS") {
    return {
      bg: "#F59E0B",
      ring: "rgba(245,158,11,0.32)",
      badgeBg: "#FFFBEB",
      badgeText: "#B45309",
    };
  }
  return {
    bg: "#D81174",
    ring: "rgba(216,17,116,0.32)",
    badgeBg: "#FDF2F8",
    badgeText: "#A50064",
  };
}

export default function LeafletDeliveryMap({
  hubs,
  selectedHubId,
  onSelectHub,
  optimized,
  shipperActive,
  kitchenName = KITCHEN_LOCATION.name,
  kitchen = KITCHEN_LOCATION,
  approximateHubs = false,
  isLiveMode = false,
  onRouteMetrics,
}: LeafletDeliveryMapProps) {
  const kLat = kitchen.lat;
  const kLng = kitchen.lng;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const shipperMarkerRef = useRef<maplibregl.Marker | null>(null);
  const routeCoordsRef = useRef<Array<[number, number]>>([]); // [lng, lat]
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [is3D, setIs3D] = useState(true);
  const [routeBadge, setRouteBadge] = useState<{
    distanceKm: number;
    durationMin: number;
    source: "OSRM" | "ESTIMATE";
  } | null>(null);
  const [shipperProgress, setShipperProgress] = useState(0.26);
  const [awayFromKitchen, setAwayFromKitchen] = useState(false);
  const kitchenRef = useRef({ lat: kLat, lng: kLng });
  kitchenRef.current = { lat: kLat, lng: kLng };

  // 1. Khởi tạo bản đồ WebGL 3D với MapLibre GL + OpenFreeMap Liberty (miễn phí 100%, không cần API key)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      // Tránh lỗi Next.js Webpack resolve worker URL về "/"
      maplibregl.setWorkerUrl("/maplibre-gl-worker.js");

      map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_3D_STYLE,
        center: [kLng + 0.0036, kLat + 0.0004],
        zoom: 15.7,
        pitch: 58,
        bearing: -20,
        maxPitch: 70,
        attributionControl: { compact: true },
      });
    } catch {
      setMapError(true);
      return;
    }

    // Hiện nút "Về quán" khi người dùng kéo bản đồ ra xa vị trí quán
    map.on("moveend", () => {
      const c = map.getCenter();
      setAwayFromKitchen(haversineKm({ lat: c.lat, lng: c.lng }, kitchenRef.current) > 0.6);
    });

    map.on("load", () => {
      // Nguồn tuyến đường OSRM
      map.addSource("tinting-route", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [] },
        },
      });

      map.addLayer({
        id: "tinting-route-casing",
        type: "line",
        source: "tinting-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#FFFFFF",
          "line-width": 9,
          "line-opacity": 0.92,
        },
      });

      map.addLayer({
        id: "tinting-route-line",
        type: "line",
        source: "tinting-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#A50064",
          "line-width": 4.8,
          "line-opacity": 0.95,
        },
      });

      // Tòa nhà OSM có sẵn trên nền: vẽ lại thành tòa nhà có từng tầng thay vì khối đặc
      styleOsmBuildingsAsFloors(map);

      // Mô hình tòa nhà 3D tại các điểm giao (chung cư, KTX, cổng, dãy trọ, Bếp)
      map.addSource("tinting-towers", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "tinting-towers-3d",
        type: "fill-extrusion",
        source: "tinting-towers",
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-base": ["get", "base"],
          "fill-extrusion-opacity": 1,
          "fill-extrusion-vertical-gradient": true,
        },
      });

      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      shipperMarkerRef.current?.remove();
      shipperMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // 2. Cập nhật tuyến đường giao thông thật qua OSRM miễn phí
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const routeSource = map.getSource("tinting-route") as maplibregl.GeoJSONSource | undefined;
    if (!routeSource) return;

    if (hubs.length === 0) {
      routeCoordsRef.current = [];
      routeSource.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: [] },
      });
      setRouteBadge(null);
      return;
    }

    const waypoints = [
      { lat: kLat, lng: kLng },
      ...hubs.map((h) => ({ lat: h.location.lat, lng: h.location.lng })),
    ];

    let cancelled = false;

    const applyRoute = (
      coordsLngLat: Array<[number, number]>,
      distanceKm: number,
      durationMin: number,
      source: "OSRM" | "ESTIMATE"
    ) => {
      if (cancelled || !mapRef.current) return;
      routeCoordsRef.current = coordsLngLat;
      const src = mapRef.current.getSource("tinting-route") as maplibregl.GeoJSONSource | undefined;
      src?.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coordsLngLat },
      });
      if (mapRef.current.getLayer("tinting-route-line")) {
        mapRef.current.setPaintProperty(
          "tinting-route-line",
          "line-color",
          optimized ? "#7A0047" : "#A50064"
        );
        mapRef.current.setPaintProperty(
          "tinting-route-line",
          "line-dasharray",
          optimized ? [1, 0] : [2, 1.5]
        );
      }
      const metrics = {
        distanceKm: Number(distanceKm.toFixed(1)),
        durationMin: Math.max(3, Math.round(durationMin)),
        source,
      };
      setRouteBadge(metrics);
      onRouteMetrics?.(metrics);
    };

    // Vẽ nhanh tuyến ước tính trong lúc chờ OSRM
    let fallbackKm = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      fallbackKm += haversineKm(waypoints[i], waypoints[i + 1]);
    }
    const fallbackLngLat: Array<[number, number]> = waypoints.map((w) => [w.lng, w.lat]);
    applyRoute(
      fallbackLngLat,
      fallbackKm * 1.25,
      ((fallbackKm * 1.25) / 18) * 60 + hubs.length * 2,
      "ESTIMATE"
    );

    const coordStr = waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(";");
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;

    fetch(osrmUrl, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const route = data?.routes?.[0];
        const geoCoords: Array<[number, number]> | undefined = route?.geometry?.coordinates;
        if (!geoCoords || geoCoords.length < 2) return;
        const km = (route.distance ?? fallbackKm * 1000) / 1000;
        const min = (route.duration ?? km * 180) / 60 + hubs.length * 1.5;
        applyRoute(geoCoords, km, min, "OSRM");
      })
      .catch(() => {
        // Giữ nguyên tuyến dự phòng
      });

    return () => {
      cancelled = true;
    };
  }, [hubs, optimized, mapReady, onRouteMetrics, kLat, kLng]);

  // 3. Cập nhật mô hình tòa nhà 3D (fill-extrusion) + marker có thể bấm chọn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Cập nhật GeoJSON mô hình tòa nhà
    const towersSrc = map.getSource("tinting-towers") as maplibregl.GeoJSONSource | undefined;
    if (towersSrc) {
      const features = [
        ...partsToFeatures(
          buildBuildingModel({
            id: "kitchen",
            name: kitchenName,
            lat: kLat,
            lng: kLng,
            status: "PAID",
            selected: false,
            kind: "KITCHEN",
          }),
          "kitchen"
        ),
        ...hubs.flatMap((hub) =>
          partsToFeatures(
            buildBuildingModel({
              id: hub.id,
              name: hub.name,
              addressHint: hub.location.addressHint,
              lat: hub.location.lat,
              lng: hub.location.lng,
              status: hub.status,
              selected: hub.id === selectedHubId,
            }),
            hub.id
          )
        ),
      ];
      towersSrc.setData({ type: "FeatureCollection", features });
    }

    // Xóa marker cũ và vẽ lại marker mới
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Marker Bếp: ghim nhỏ, tên nằm bên phải để không che mô hình nhà phố phía sau
    const kitchenEl = document.createElement("div");
    kitchenEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:5px;pointer-events:none;">
        <div style="flex:none;width:24px;height:24px;border-radius:9999px;background:linear-gradient(135deg,#4D042D,#A50064);display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px rgba(165,0,100,0.22),0 4px 10px rgba(77,4,45,0.35);border:2px solid #fff;font-size:12px;line-height:1;">
          👩‍🍳
        </div>
        <div style="background:#4D042D;color:#fff;font-weight:600;font-size:10.5px;padding:1px 8px;border-radius:9999px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.2);">
          ${escapeHtml(kitchenName)}
        </div>
      </div>
    `;
    const kitchenMarker = new maplibregl.Marker({ element: kitchenEl, anchor: "left", offset: [-12, 0] })
      .setLngLat([kLng, kLat])
      .addTo(map);
    markersRef.current.push(kitchenMarker);

    // Marker từng điểm giao
    hubs.forEach((hub, idx) => {
      const colors = hubColor(hub.status);
      const isSelected = hub.id === selectedHubId;
      const statusText =
        hub.status === "PAID"
          ? "Đã trả ✓"
          : hub.status === "AMBIGUOUS"
            ? `${hub.ambiguousCount} cần chọn giúp`
            : `${hub.unpaidCount} chưa trả`;

      const el = document.createElement("div");
      el.style.cursor = "pointer";
      // Marker nằm ngang: ghim số thứ tự ở đúng điểm giao, thẻ tên bên phải
      // để không che mô hình tòa nhà phía sau. Chỉ điểm đang chọn mới hiện dòng trạng thái.
      el.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;">
          <div style="flex:none;width:30px;height:30px;border-radius:9999px;background:${colors.bg};color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 ${isSelected ? 6 : 4}px ${colors.ring},0 6px 14px rgba(0,0,0,0.25);">
            ${idx + 1}
          </div>
          <div style="background:rgba(255,255,255,0.96);border:${isSelected ? `2px solid ${colors.bg}` : "1px solid #E2E8F0"};border-radius:12px;padding:${isSelected ? "5px 10px" : "3px 9px"};box-shadow:${isSelected ? "0 10px 24px rgba(165,0,100,0.25)" : "0 4px 12px rgba(15,23,42,0.12)"};white-space:nowrap;">
            <div style="display:flex;align-items:center;gap:5px;font-size:12px;">
              <span style="font-weight:600;color:#1A0512;">${escapeHtml(hub.name)}</span>
              <span style="font-weight:500;color:#6B7280;">· ${hub.orders.length} đơn</span>
            </div>
            ${
              isSelected
                ? `<div style="margin-top:3px;display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:600;">
                    <span style="background:${colors.badgeBg};color:${colors.badgeText};padding:1px 7px;border-radius:9999px;">${escapeHtml(statusText)}</span>
                    <span style="color:#6B7280;font-weight:500;">${hub.totalPortions} phần</span>
                  </div>`
                : ""
            }
          </div>
        </div>
      `;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectHub(hub.id);
        map.easeTo({
          center: [hub.location.lng, hub.location.lat],
          duration: 650,
          pitch: is3D ? 58 : 0,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "left", offset: [-15, 0] })
        .setLngLat([hub.location.lng, hub.location.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [hubs, selectedHubId, mapReady, onSelectHub, is3D, kitchenName, kLat, kLng]);

  // 4. Hiệu ứng Shipper di chuyển dọc tuyến đường 3D
  useEffect(() => {
    if (!shipperActive || hubs.length === 0) {
      shipperMarkerRef.current?.remove();
      shipperMarkerRef.current = null;
      return;
    }
    const timer = window.setInterval(() => {
      setShipperProgress((prev) => (prev >= 0.96 ? 0.08 : prev + 0.03));
    }, 1800);
    return () => window.clearInterval(timer);
  }, [shipperActive, hubs.length]);

  useEffect(() => {
    const map = mapRef.current;
    const coords = routeCoordsRef.current;
    if (!map || !mapReady || !shipperActive || coords.length < 2) return;

    const idx = Math.min(coords.length - 1, Math.floor(shipperProgress * (coords.length - 1)));
    const [lng, lat] = coords[idx];
    const targetHub = hubs[Math.min(hubs.length - 1, Math.floor(shipperProgress * hubs.length))];

    const el = document.createElement("div");
    el.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        <div style="background:#0F172A;color:#fff;font-size:10.5px;font-weight:600;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 16px rgba(15,23,42,0.35);margin-bottom:3px;">
          🛵 ${isLiveMode ? "Shipper" : "Shipper Minh"} → ${escapeHtml(targetHub?.name ?? "Điểm giao")}
        </div>
        <div style="width:28px;height:28px;border-radius:9999px;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 0 0 5px rgba(37,99,235,0.32);">
          🛵
        </div>
      </div>
    `;

    shipperMarkerRef.current?.remove();
    shipperMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(map);
  }, [shipperProgress, shipperActive, hubs, mapReady, isLiveMode]);

  // Bay về quán mỗi khi vị trí quán đổi (VD: vừa đặt bằng GPS / bấm trên bản đồ)
  const firstKitchenRef = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (firstKitchenRef.current) {
      firstKitchenRef.current = false;
      return;
    }
    map.flyTo({ center: [kLng, kLat], zoom: 16.4, duration: 1200 });
  }, [kLat, kLng, mapReady]);

  const handleGoKitchen = () => {
    mapRef.current?.flyTo({
      center: [kLng, kLat],
      zoom: 16.6,
      pitch: is3D ? 58 : 0,
      bearing: is3D ? -20 : 0,
      duration: 900,
    });
  };

  const handleToggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    mapRef.current?.easeTo({
      pitch: next ? 58 : 0,
      bearing: next ? -20 : 0,
      duration: 600,
    });
  };

  const handleRotate = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: map.getBearing() + 45, duration: 500 });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = new maplibregl.LngLatBounds(
      [kLng, kLat],
      [kLng, kLat]
    );
    hubs.forEach((h) => bounds.extend([h.location.lng, h.location.lat]));
    map.fitBounds(bounds, {
      padding: { top: 90, bottom: 90, left: 70, right: 70 },
      maxZoom: 16.2,
      pitch: is3D ? 58 : 0,
      bearing: is3D ? -20 : 0,
      duration: 700,
    });
  };

  /** Đảm bảo MapLibre tự resize khi bản đồ mở rộng chiều ngang / chiều cao */
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      mapRef.current?.resize();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mapReady]);

  if (mapError) {
    return (
      <div className="flex h-[420px] w-full flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-slate-50 px-6 text-center shadow-sm">
        <p className="text-sm font-bold text-[#1A0512]">
          Trình duyệt chưa bật đồ họa 3D (WebGL)
        </p>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#6B7280]">
          Bạn vẫn có thể xem đầy đủ danh sách điểm giao, tối ưu tuyến và đánh dấu đã giao ở cột bên cạnh bình thường.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[500px] w-full overflow-hidden rounded-3xl border border-[#F1E4EB] bg-[#EDF1F5] shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.18)] lg:h-[calc(100dvh-215px)] lg:min-h-[540px] lg:max-h-[650px]">
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Route ETA & 3D Badge Floating Pill */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2">
        {routeBadge && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200/80 bg-white/95 px-3 py-1.5 text-xs font-extrabold text-[#1A0512] shadow-md backdrop-blur-xs">
            <Bike className="h-3.5 w-3.5 text-[#A50064]" />
            <span>
              ~{routeBadge.durationMin} phút · {routeBadge.distanceKm} km
            </span>
            <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
              {routeBadge.source === "OSRM" ? "OSRM Live" : "Ước tính"}
            </span>
          </div>
        )}
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-white/95 px-2.5 py-1.5 text-[11px] font-extrabold text-indigo-700 shadow-sm">
          <Box className="h-3.5 w-3.5" />
          Bản đồ 3D Vector
        </span>
        {approximateHubs && (
          <span
            title="Chưa có địa chỉ thật của điểm giao nên Tin Ting đặt tạm quanh quán của bạn"
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 shadow-sm"
          >
            <Info className="h-3.5 w-3.5" />
            Điểm giao: vị trí ước lượng
          </span>
        )}
      </div>

      {/* Nút nổi "Về quán" khi đã kéo bản đồ ra xa */}
      {awayFromKitchen && (
        <button
          type="button"
          onClick={handleGoKitchen}
          className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#A50064] px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-pink-900/25 transition hover:bg-[#8C0055] cursor-pointer"
        >
          <Store className="h-4 w-4" />
          Về vị trí quán
        </button>
      )}

      {/* 3D / Rotate / Zoom Controls (bottom right) */}
      <div className="absolute bottom-14 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleGoKitchen}
          title="Về vị trí quán"
          aria-label="Về vị trí quán"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-pink-200 bg-white text-[#A50064] shadow-sm hover:bg-pink-50 cursor-pointer"
        >
          <Store className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleToggle3D}
          title={is3D ? "Chuyển sang góc nhìn 2D" : "Chuyển sang góc nhìn 3D"}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border text-[11px] font-black shadow-sm transition cursor-pointer ${
            is3D
              ? "border-[#A50064] bg-[#A50064] text-white"
              : "border-slate-200 bg-white text-[#1A0512] hover:bg-pink-50"
          }`}
        >
          {is3D ? "3D" : "2D"}
        </button>
        <button
          type="button"
          onClick={handleRotate}
          title="Xoay góc nhìn 3D"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#1A0512] shadow-sm hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          title="Căn giữa toàn bộ tuyến giao"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#1A0512] shadow-sm hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
        >
          <Compass className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title="Phóng to"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#1A0512] shadow-sm hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title="Thu nhỏ"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#1A0512] shadow-sm hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Legend Bar */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-14 z-10 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#374151] shadow-sm backdrop-blur-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            Đã trả
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D81174]" />
            Chưa trả
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Cần chọn giúp
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4D042D]" />
            Bếp
          </span>
          {shipperActive && (
            <span className="inline-flex items-center gap-1.5 text-blue-700">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600 animate-pulse" />
              Shipper đang giao
            </span>
          )}
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#374151] shadow-sm">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          SĐT &amp; số phòng tự xóa sau giao
        </div>
      </div>
    </div>
  );
}
