"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Bike,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  QrCode,
  Route,
  Sparkles,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SendQRModal } from "@/features/condo-gate/SendQRModal";
import type { BankConnectionConfig } from "@/features/condo-gate/BankConnectModal";
import { formatVND } from "@/lib/core-engine";
import { toServerSnapshot } from "@/lib/order-snapshot";
import type { Order } from "@/types/khop";
import type { DeliveryHubCluster } from "./LeafletDeliveryMap";
import {
  KITCHEN_LOCATION,
  getFoodImageForOrder,
  haversineKm,
  resolveHubLocation,
  type KitchenPoint,
} from "./map-locations";

const LeafletDeliveryMap = dynamic(() => import("./LeafletDeliveryMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[500px] w-full flex-col items-center justify-center gap-2 rounded-3xl border border-[#F1E4EB] bg-white text-xs font-semibold text-[#5B4352] lg:h-[calc(100dvh-215px)] lg:min-h-[540px] lg:max-h-[650px]">
      <Loader2 className="h-5 w-5 animate-spin text-[#A50064]" />
      Đang tải bản đồ giao hàng OpenStreetMap + OSRM…
    </div>
  ),
});

type MapFilter = "ALL" | "UNPAID" | "PAID" | "AMBIGUOUS";

interface DeliveryMapViewProps {
  orders: Order[];
  bankConfig: BankConnectionConfig;
  isLiveMode?: boolean;
  hasLiveFanpage?: boolean;
  shopName?: string;
  /** Vị trí quán của người bán; không có thì dùng Bếp mẫu */
  kitchen?: KitchenPoint | null;
  /** Mở hộp thoại đặt / đổi vị trí quán (chỉ cho quán thật) */
  onChangeKitchenLocation?: () => void;
  onOrderUpdated: (updated: Order) => void;
  onOpenKitchenTab?: () => void;
  onImportFromFacebook?: () => void;
  onOpenGroupGuide?: () => void;
  onOpenPasteOrder?: () => void;
}

export function DeliveryMapView({
  orders,
  bankConfig,
  isLiveMode = false,
  hasLiveFanpage = false,
  shopName,
  kitchen: kitchenProp,
  onChangeKitchenLocation,
  onOrderUpdated,
  onOpenKitchenTab,
  onImportFromFacebook,
  onOpenPasteOrder,
}: DeliveryMapViewProps) {
  const [filter, setFilter] = useState<MapFilter>("ALL");
  const [selectedHubId, setSelectedHubId] = useState<string | null>(null);
  const [optimized, setOptimized] = useState(true);
  const [shipperActive, setShipperActive] = useState(true);
  const [qrOrder, setQrOrder] = useState<Order | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const kitchen: KitchenPoint = kitchenProp ?? KITCHEN_LOCATION;
  const kitchenLat = kitchen.lat;
  const kitchenLng = kitchen.lng;

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== "BOOMED"),
    [orders]
  );

  // Thống kê tổng quan thanh trên cùng
  const stats = useMemo(() => {
    let portions = 0;
    let unpaid = 0;
    let paid = 0;
    let ambiguous = 0;
    let collected = 0;
    let expected = 0;

    for (const o of activeOrders) {
      portions += o.items.reduce((s, i) => s + i.qty, 0);
      expected += o.totalAmount;
      collected += Math.min(o.paidAmount, o.totalAmount);
      if (o.status === "PAID" || o.status === "DELIVERED" || o.status === "OVERPAID") {
        paid += 1;
      } else {
        unpaid += 1;
      }
      if (o.confidenceMin < 0.8) {
        ambiguous += 1;
      }
    }
    return {
      total: activeOrders.length,
      portions,
      unpaid,
      paid,
      ambiguous,
      collected,
      expected,
    };
  }, [activeOrders]);

  // Lọc đơn theo bộ lọc
  const filteredOrders = useMemo(() => {
    return activeOrders.filter((o) => {
      if (filter === "UNPAID") {
        return o.status === "PENDING" || o.status === "PARTIAL";
      }
      if (filter === "PAID") {
        return o.status === "PAID" || o.status === "DELIVERED" || o.status === "OVERPAID";
      }
      if (filter === "AMBIGUOUS") {
        return o.confidenceMin < 0.8;
      }
      return true;
    });
  }, [activeOrders, filter]);

  // Gom đơn theo điểm giao (hub) và sắp xếp lộ trình tối ưu (Nearest Neighbor từ Bếp)
  const hubs = useMemo<DeliveryHubCluster[]>(() => {
    const map = new Map<string, Order[]>();
    for (const o of filteredOrders) {
      const key = o.buildingOrTable.trim() || "Điểm giao khác";
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }

    const clusters: DeliveryHubCluster[] = Array.from(map.entries()).map(([name, list]) => {
      const totalPortions = list.reduce(
        (sum, o) => sum + o.items.reduce((s, i) => s + i.qty, 0),
        0
      );
      const unpaidOrders = list.filter(
        (o) => o.status === "PENDING" || o.status === "PARTIAL"
      );
      const paidOrders = list.filter(
        (o) => o.status === "PAID" || o.status === "DELIVERED" || o.status === "OVERPAID"
      );
      const ambiguousCount = list.filter((o) => o.confidenceMin < 0.8).length;
      const unpaidAmount = unpaidOrders.reduce(
        (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
        0
      );
      const totalAmount = list.reduce((s, o) => s + o.totalAmount, 0);
      const times = list
        .map((o) => o.deliveryTime?.time)
        .filter((t): t is string => Boolean(t))
        .sort();

      const status: DeliveryHubCluster["status"] =
        ambiguousCount > 0 ? "AMBIGUOUS" : unpaidOrders.length > 0 ? "UNPAID" : "PAID";

      return {
        id: name.toLowerCase(),
        name,
        location: resolveHubLocation(name, { lat: kitchenLat, lng: kitchenLng }),
        orders: list,
        totalPortions,
        unpaidCount: unpaidOrders.length,
        paidCount: paidOrders.length,
        ambiguousCount,
        unpaidAmount,
        totalAmount,
        earliestDeliveryTime: times[0],
        status,
      };
    });

    if (!optimized || clusters.length <= 1) return clusters;

    // Tối ưu lộ trình theo thuật toán Nearest Neighbor bắt đầu từ quán
    const remaining = [...clusters];
    const ordered: DeliveryHubCluster[] = [];
    let currentPos: { lat: number; lng: number } = { lat: kitchenLat, lng: kitchenLng };

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = haversineKm(currentPos, remaining[i].location);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      ordered.push(next);
      currentPos = next.location;
    }

    return ordered;
  }, [filteredOrders, optimized, kitchenLat, kitchenLng]);

  const activeHub = useMemo(() => {
    if (hubs.length === 0) return null;
    return hubs.find((h) => h.id === selectedHubId) ?? hubs[0];
  }, [hubs, selectedHubId]);

  const nextHub = useMemo(() => {
    if (!activeHub || hubs.length <= 1) return null;
    const idx = hubs.findIndex((h) => h.id === activeHub.id);
    return hubs[(idx + 1) % hubs.length];
  }, [hubs, activeHub]);

  const nextHubDistanceM = useMemo(() => {
    if (!activeHub || !nextHub) return 0;
    return Math.round(haversineKm(activeHub.location, nextHub.location) * 1000);
  }, [activeHub, nextHub]);

  // Hành động nhanh trên thẻ đơn ngay trong panel bản đồ (gọi đúng POST /api/orders)
  const handleMarkCashPaid = async (order: Order) => {
    setBusyOrderId(order.id);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "collect_cash",
          mode: isLiveMode ? "live" : "demo",
          orderId: order.id,
          order: toServerSnapshot(order),
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        onOrderUpdated({ ...order, ...data.order });
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleMarkDelivered = async (order: Order) => {
    setBusyOrderId(order.id);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_delivered",
          mode: isLiveMode ? "live" : "demo",
          orderId: order.id,
          order: toServerSnapshot(order),
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        onOrderUpdated({ ...order, ...data.order, delivery: undefined });
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const isEggAmbiguousOrder = (order: Order) =>
    order.items.some(
      (i) =>
        i.confidence < 0.8 &&
        /trứng|ốp la|sườn|đặc biệt/i.test(`${i.name} ${i.note ?? ""}`)
    );

  const persistUpdatedOrder = (updated: Order) => {
    onOrderUpdated(updated);
    fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: isLiveMode ? "live" : "demo",
        order: toServerSnapshot(updated),
      }),
    }).catch(() => {});
  };

  const handleResolveAmbiguous = (order: Order, choice: "WITH_EGG" | "NO_EGG" | "CONFIRM") => {
    const newItems = order.items.map((item) => {
      if (item.confidence >= 0.8) return item;
      const baseName = item.name.replace(/\(\?\)/g, "").trim();
      if (choice === "CONFIRM") {
        return {
          ...item,
          name: baseName,
          confidence: 1,
        };
      }
      return {
        ...item,
        name: choice === "WITH_EGG" ? `${baseName} + Trứng ốp la` : `${baseName} (không trứng)`,
        unitPrice: choice === "WITH_EGG" ? item.unitPrice + 10000 : item.unitPrice,
        note: choice === "WITH_EGG" ? "Đã chọn có trứng" : "Đã chọn không trứng",
        confidence: 1,
      };
    });
    const newTotal = newItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    persistUpdatedOrder({
      ...order,
      items: newItems,
      totalAmount: newTotal,
      confidenceMin: 1,
      updatedAt: new Date().toISOString(),
    });
  };

  const pctCollected =
    stats.expected > 0 ? Math.min(100, Math.round((stats.collected / stats.expected) * 100)) : 0;

  return (
    <div className="space-y-3">
      {/* Thanh điều khiển 1 dòng duy nhất, gọn gàng & căn đều trái-phải */}
      <div className="rounded-3xl border border-[#F1E4EB] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.18)]">
        <div className="flex items-center justify-between gap-3 overflow-x-auto">
          {/* Cụm trái: Tiêu đề + Bộ lọc trạng thái */}
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex items-center gap-2">
              <h2 className="whitespace-nowrap text-base font-extrabold tracking-tight text-[#1F0A16]">
                Bản đồ giao
              </h2>
              <span className="hidden whitespace-nowrap rounded-full bg-[#F6EEF2] px-2.5 py-0.5 text-[11px] font-bold text-[#5B4352] xl:inline-flex">
                {stats.total} đơn · {stats.portions} phần
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[#F6EEF2] p-1">
              <FilterPill
                active={filter === "ALL"}
                onClick={() => setFilter("ALL")}
                label="Tất cả"
                count={stats.total}
              />
              <FilterPill
                active={filter === "UNPAID"}
                onClick={() => setFilter("UNPAID")}
                dotColor="#BE123C"
                label="Chưa trả"
                count={stats.unpaid}
              />
              <FilterPill
                active={filter === "PAID"}
                onClick={() => setFilter("PAID")}
                dotColor="#059669"
                label="Đã trả"
                count={stats.paid}
              />
              <FilterPill
                active={filter === "AMBIGUOUS"}
                onClick={() => setFilter("AMBIGUOUS")}
                dotColor="#D97706"
                label="Cần chọn"
                count={stats.ambiguous}
              />
            </div>
          </div>

          {/* Cụm phải: Tiến độ thu tiền gọn 1 dòng + 3 nút hành động */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#2A0619] to-[#5A1240] px-3.5 py-1.5 whitespace-nowrap shadow-[0_8px_20px_-10px_rgba(42,6,25,0.7)]">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-pink-100/75">Đã thu</span>
              <span className="text-xs font-extrabold text-white tabular-nums">
                {formatVND(stats.collected)}
                <span className="font-medium text-pink-100/60"> / {formatVND(stats.expected)}</span>
              </span>
              <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-white/15 2xl:block">
                <span
                  className="block h-full rounded-full bg-[#5CC98A] transition-all duration-500"
                  style={{ width: `${pctCollected}%` }}
                />
              </span>
              <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                {pctCollected}%
              </span>
            </div>

            <span className="h-5 w-px bg-[#F1E4EB]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setOptimized((v) => !v)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                optimized
                  ? "border-pink-200 bg-[#FDF2F8] text-[#A50064]"
                  : "border-[#EADBE3] bg-white text-[#5B4352] hover:bg-[#FDF2F8]"
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              {optimized ? "Tối ưu tuyến" : "Tối ưu"}
            </button>

            {onChangeKitchenLocation && (
              <button
                type="button"
                onClick={onChangeKitchenLocation}
                title="Đặt lại vị trí quán bằng GPS hoặc bấm trên bản đồ"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#EADBE3] bg-white px-3.5 text-xs font-bold whitespace-nowrap text-[#1F0A16] transition hover:border-pink-200 hover:bg-[#FDF2F8] hover:text-[#A50064] cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-[#A50064]" />
                Vị trí quán
              </button>
            )}

            <button
              type="button"
              onClick={() => setShipperActive((v) => !v)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                shipperActive
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-[#EADBE3] bg-white text-[#5B4352] hover:bg-slate-50"
              }`}
            >
              <Bike className="h-3.5 w-3.5" />
              Shipper
            </button>
          </div>
        </div>
      </div>

      {/* Bản đồ rộng tối đa + Cột chi tiết điểm giao gọn cố định 370-390px */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="min-w-0">
          <LeafletDeliveryMap
            hubs={hubs}
            selectedHubId={activeHub?.id ?? null}
            onSelectHub={setSelectedHubId}
            optimized={optimized}
            shipperActive={shipperActive}
            isLiveMode={isLiveMode}
            kitchenName={isLiveMode ? shopName || "Quán của bạn" : KITCHEN_LOCATION.name}
            kitchen={kitchen}
            approximateHubs={hubs.some((h) => "approximate" in h.location && h.location.approximate === true)}
          />
        </div>

        {/* Right Interactive Sidebar Panel */}
        <aside className="flex flex-col justify-between rounded-3xl border border-[#F1E4EB] bg-white p-4 shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.18)] lg:h-[calc(100dvh-215px)] lg:min-h-[540px] lg:max-h-[650px]">
          {!activeHub ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-[#A50064]">
                <MapPin className="h-6 w-6" />
              </div>
              <div className="text-sm font-extrabold text-[#1A0512]">
                {isLiveMode && orders.length === 0 ? "Chưa có đơn trên bản đồ" : "Không có đơn phù hợp"}
              </div>
              <p className="text-xs text-[#6B7280]">
                {isLiveMode && orders.length === 0
                  ? "Thêm đơn để ghim điểm giao lên bản đồ 3D."
                  : "Thử chọn lại bộ lọc “Tất cả”."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {isLiveMode && onOpenPasteOrder && (
                  <Button size="sm" onClick={onOpenPasteOrder}>
                    Thêm đơn
                  </Button>
                )}
                {hasLiveFanpage && onImportFromFacebook && (
                  <Button size="sm" variant="outline" onClick={onImportFromFacebook}>
                    Chọn bài Fanpage
                  </Button>
                )}
                {!isLiveMode && onOpenKitchenTab && (
                  <Button size="sm" variant="outline" onClick={onOpenKitchenTab}>
                    Xem đơn hàng
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex min-h-0 flex-1 flex-col">
                {/* Hub Header */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-[#A50064]">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-black text-[#1A0512]">
                        {activeHub.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
                        <span>
                          {activeHub.orders.length} đơn · {activeHub.totalPortions} phần
                        </span>
                        {activeHub.earliestDeliveryTime && (
                          <span className="inline-flex items-center gap-0.5 text-[#A50064]">
                            · <Clock className="h-3 w-3" /> Giao {activeHub.earliestDeliveryTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${kitchen.lat},${kitchen.lng}&destination=${activeHub.location.lat},${activeHub.location.lng}&travelmode=two-wheeler`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-[#1A0512] hover:border-pink-200 hover:bg-pink-50 hover:text-[#A50064]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Chỉ đường
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                </div>

                {/* Unpaid Amount Banner */}
                <div
                  className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold ${
                    activeHub.unpaidAmount > 0
                      ? "bg-pink-50/90 text-[#A50064]"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span>
                    {activeHub.unpaidAmount > 0
                      ? "Cần thu tại điểm này"
                      : "Đã thu đủ tại điểm này"}
                  </span>
                  <span className="text-sm font-black">
                    {activeHub.unpaidAmount > 0
                      ? formatVND(activeHub.unpaidAmount)
                      : formatVND(activeHub.totalAmount)}
                  </span>
                </div>

                {/* Orders List in Selected Hub */}
                <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {activeHub.orders.map((order) => {
                    const isUnpaid = order.status === "PENDING" || order.status === "PARTIAL";
                    const isAmbiguous = order.confidenceMin < 0.8;
                    const busy = busyOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        className={`rounded-2xl border p-3 transition ${
                          isAmbiguous
                            ? "border-amber-200 bg-amber-50/40"
                            : isUnpaid
                              ? "border-pink-100 bg-white"
                              : "border-emerald-200/80 bg-emerald-50/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getFoodImageForOrder(order)}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-200/80"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-extrabold text-[#1A0512]">
                                  {order.customerAlias}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-[#6B7280]">
                                <span className="font-bold text-[#A50064]">{order.orderCode}</span>
                                {order.delivery?.room
                                  ? ` · ${order.delivery.room} (tự xóa 2h)`
                                  : ` · ${order.buildingOrTable}`}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <StatusBadge status={order.status} />
                            <div className="mt-1 text-sm font-black text-[#1A0512]">
                              {formatVND(order.totalAmount)}
                            </div>
                          </div>
                        </div>

                        {/* Items */}
                        <ul className="mt-2 space-y-1 text-xs text-[#374151]">
                          {order.items.map((item) => (
                            <li
                              key={item.id}
                              className={`flex items-baseline justify-between gap-2 rounded-lg px-2 py-1 ${
                                item.confidence < 0.8
                                  ? "bg-amber-100/70 text-amber-950 font-semibold"
                                  : "bg-slate-50"
                              }`}
                            >
                              <span>
                                <b>{item.qty}×</b> {item.name}
                                {item.note && (
                                  <span className="ml-1 text-[11px] text-[#6B7280]">
                                    · {item.note}
                                  </span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {/* Quick-resolve for ambiguous items */}
                        {isAmbiguous && (
                          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2">
                            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-amber-900">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                              AI chưa chắc chắn — xác nhận nhanh:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {isEggAmbiguousOrder(order) ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveAmbiguous(order, "WITH_EGG")}
                                    className="rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100 cursor-pointer"
                                  >
                                    <Sparkles className="mr-1 inline h-3 w-3 text-amber-600" />
                                    Có trứng (+10k)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveAmbiguous(order, "NO_EGG")}
                                    className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#374151] hover:bg-slate-100 cursor-pointer"
                                  >
                                    Không trứng
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveAmbiguous(order, "CONFIRM")}
                                    className="rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100 cursor-pointer"
                                  >
                                    <Sparkles className="mr-1 inline h-3 w-3 text-amber-600" />
                                    Xác nhận món đúng
                                  </button>
                                  {onOpenKitchenTab && (
                                    <button
                                      type="button"
                                      onClick={onOpenKitchenTab}
                                      className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#374151] hover:bg-slate-100 cursor-pointer"
                                    >
                                      Sửa món / giá ở Bếp
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {isUnpaid && (
                            <>
                              <button
                                type="button"
                                onClick={() => setQrOrder(order)}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#A50064] to-[#D81174] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                Gửi QR
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleMarkCashPaid(order)}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#1A0512] hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                              >
                                <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                                Nhận tiền mặt
                              </button>
                            </>
                          )}
                          {order.status === "PAID" && (
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {order.lastSenderName
                                  ? `Khớp từ ${order.lastSenderName}`
                                  : "Đã thanh toán đủ"}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleMarkDelivered(order)}
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                              >
                                <Truck className="h-3 w-3" />
                                Đã giao
                              </button>
                            </div>
                          )}
                          {order.status === "DELIVERED" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Đã giao xong · SĐT &amp; phòng đã xóa
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Next Stop Preview Card (matching reference mockup bottom right) */}
              {nextHub && (
                <button
                  type="button"
                  onClick={() => setSelectedHubId(nextHub.id)}
                  className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50/90 p-3 text-left transition hover:border-pink-200 hover:bg-pink-50/40 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                    <span>
                      Điểm tiếp theo · {nextHub.name} (~{nextHubDistanceM}m)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#A50064]" />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-[#1A0512]">
                        {nextHub.orders[0]?.customerAlias}
                        {nextHub.orders.length > 1 && ` +${nextHub.orders.length - 1} khách`}
                      </div>
                      <div className="text-[11px] text-[#6B7280]">
                        {nextHub.orders.length} đơn · {nextHub.totalPortions} phần
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          nextHub.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-pink-100 text-[#A50064]"
                        }`}
                      >
                        {nextHub.status === "PAID" ? "Đã trả" : `${nextHub.unpaidCount} chưa trả`}
                      </span>
                      <div className="mt-0.5 text-xs font-black text-[#1A0512]">
                        {formatVND(nextHub.totalAmount)}
                      </div>
                    </div>
                  </div>
                </button>
              )}
            </>
          )}
        </aside>
      </div>

      {qrOrder && (
        <SendQRModal
          order={qrOrder}
          bankConfig={bankConfig}
          onClose={() => setQrOrder(null)}
        />
      )}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  label,
  count,
  dotColor,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dotColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
        active
          ? "bg-white text-[#A50064] shadow-[0_1px_3px_rgba(31,10,22,0.12)]"
          : "text-[#5B4352] hover:text-[#1F0A16]"
      }`}
    >
      {dotColor && (
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: dotColor }}
        />
      )}
      <span>{label}</span>
      <span
        className={`text-[11px] font-extrabold ${
          active ? "text-[#A50064]" : "text-[#8E7583]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}
