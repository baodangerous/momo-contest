"use client";

import { toServerSnapshot } from "@/lib/order-snapshot";
import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  Flame,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QRCard } from "@/components/ui/QRCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatVND, normalizeCustomerKey } from "@/lib/core-engine";
import { RISKY_SELLER, TRUSTED_SELLER } from "@/lib/demo-data";
import { maskForDisplay } from "@/lib/privacy";
import type { BankConnectionConfig } from "@/features/condo-gate/BankConnectModal";
import type { Order } from "@/types/khop";

interface CustomerPayViewProps {
  orders: Order[];
  onOrderUpdated: (order: Order) => void;
  isLiveMode?: boolean;
  shopName?: string;
  bankConfig?: BankConnectionConfig;
}


export function CustomerPayView({
  orders,
  onOrderUpdated,
  isLiveMode = false,
  shopName,
  bankConfig,
}: CustomerPayViewProps) {
  // Danh sách persona khách hàng từ đơn hiện có (chỉ hiển thị đơn của đúng người đang đăng nhập)
  const personas = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of orders) {
      if (o.status === "BOOMED") continue;
      const key = normalizeCustomerKey(o.customerAlias);
      if (!map.has(key)) map.set(key, o.customerAlias);
    }
    return Array.from(map.entries()).map(([key, name]) => ({ key, name }));
  }, [orders]);

  const [activePersonaKey, setActivePersonaKey] = useState<string>(
    personas[0]?.key ?? "meo u"
  );
  const [demoMode, setDemoMode] = useState<"MY_ORDERS" | "SCAM_ESCROW">(
    "MY_ORDERS"
  );
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [deliveryState, setDeliveryState] = useState<
    Record<string, "EDIT" | "LOCKED" | "PURGED">
  >({});
  const [roomInput, setRoomInput] = useState("Tầng 12 - P.1204");
  const [phoneInput, setPhoneInput] = useState("0912345678");
  const [escrowStage, setEscrowStage] = useState<
    "READY" | "HELD" | "RELEASED" | "REFUNDED"
  >("READY");
  const [toast, setToast] = useState<string | null>(null);

  const currentPersona =
    personas.find((p) => p.key === activePersonaKey) ?? personas[0] ?? null;

  const myOrders = useMemo(() => {
    if (!currentPersona) return [];
    return orders.filter(
      (o) =>
        o.status !== "BOOMED" &&
        normalizeCustomerKey(o.customerAlias) === currentPersona.key
    );
  }, [orders, currentPersona]);

  const activeOrder = myOrders[0] ?? null;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Giả lập khách quét VietQR trên app Ngân hàng / MoMo -> bắn Webhook thật về Backend
  const handleSimulateCustomerPay = async (order: Order) => {
    setPayingOrderId(order.id);
    try {
      const remaining = Math.max(0, order.totalAmount - order.paidAmount);
      const sender =
        order.customerAlias === "Mèo Ú"
          ? "NGUYEN THI HOA"
          : order.customerAlias.toUpperCase();
      const res = await fetch("/api/demo/simulate-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: toServerSnapshot(order),
          provider: bankConfig?.provider || "MOMO",
          gateway_transaction_id: `CUST-DEMO-${order.orderCode.replace("#", "")}-${Date.now()}`,
          orderCode: order.orderCode,
          transferAmount: remaining,
          content: `${sender} TINTING ${order.orderCode.replace("#", "")}`,
          senderName: sender,
        }),
      });
      const data = await res.json();
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(
          `Ting! Đã thanh toán ${formatVND(remaining)} — Bếp đã nhận trạng thái Đã trả real-time!`
        );
      }
    } finally {
      setPayingOrderId(null);
    }
  };

  const handleSaveEphemeralPass = async (order: Order) => {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_delivery",
        orderId: order.id,
        order: toServerSnapshot(order),
        roomNumber: `${order.buildingOrTable} • ${roomInput}`,
        phoneNumber: phoneInput,
        deliveryNote: "Chỉ hiện cho shipper trong 2 giờ",
      }),
    });
    setDeliveryState((prev) => ({ ...prev, [order.id]: "LOCKED" }));
    showToast("Đã khóa Thẻ giao hàng ẩn danh (tự hủy sau khi nhận hàng).");
  };

  const handleConfirmReceivedAndPurge = async (order: Order) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mark_delivered",
        orderId: order.id,
        order: toServerSnapshot(order),
      }),
    });
    const data = await res.json();
    if (data.ok && data.order) {
      onOrderUpdated(data.order);
    }
    setDeliveryState((prev) => ({ ...prev, [order.id]: "PURGED" }));
    showToast("Đã xác nhận nhận hàng — SĐT & số phòng đã tự hủy khỏi hệ thống!");
  };

  const sellerProvider = bankConfig?.provider || "MOMO";
  const sellerDisplayName = isLiveMode
    ? shopName || bankConfig?.accountName || "Cửa hàng của bạn"
    : TRUSTED_SELLER.shopName;
  const sellerBankCode = isLiveMode
    ? bankConfig?.bankCode || (sellerProvider === "MOMO" ? "MOMO" : TRUSTED_SELLER.bankCode)
    : sellerProvider === "MOMO"
      ? "MOMO"
      : TRUSTED_SELLER.bankCode;
  const sellerAccountNo = isLiveMode
    ? bankConfig?.accountNo || TRUSTED_SELLER.accountNo
    : TRUSTED_SELLER.accountNo;
  const sellerAccountName = isLiveMode
    ? bankConfig?.accountName || TRUSTED_SELLER.accountName
    : TRUSTED_SELLER.accountName;

  const dState = activeOrder ? deliveryState[activeOrder.id] ?? "EDIT" : "EDIT";

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* Persona & Scenario Switcher Bar */}
      <div className="rounded-3xl bg-white border border-[#F1E4EB] p-3.5 shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.18)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1F0A16]">
            <UserCircle2 className="h-4 w-4 text-[#A50064]" />
            Xem góc khách đặt:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {personas.slice(0, 8).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setActivePersonaKey(p.key);
                  setDemoMode("MY_ORDERS");
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  demoMode === "MY_ORDERS" && currentPersona?.key === p.key
                    ? "bg-[#A50064] text-white shadow-xs"
                    : "bg-[#F6EEF2] text-[#5B4352] hover:bg-[#FDF2F8] hover:text-[#A50064]"
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {!isLiveMode && (
          <Button
            variant={demoMode === "SCAM_ESCROW" ? "danger" : "outline"}
            size="sm"
            icon={<ShieldAlert className="h-3.5 w-3.5" />}
            onClick={() =>
              setDemoMode((m) => (m === "SCAM_ESCROW" ? "MY_ORDERS" : "SCAM_ESCROW"))
            }
          >
            {demoMode === "SCAM_ESCROW"
              ? "Quay lại đơn của tôi"
              : "Thử giữ tiền an toàn (Escrow)"}
          </Button>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className="animate-pill-slide-up inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-bold text-[#064E3B] shadow-[0_12px_30px_-10px_rgba(5,150,105,0.28)]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D1FAE5] text-[#059669]">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </span>
          {toast}
        </div>
      )}

      {demoMode === "SCAM_ESCROW" ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
          <div className="space-y-4 md:col-span-7">
            <div className="rounded-2xl border-2 border-[#EF4444] bg-red-50/90 p-4 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EF4444] text-white">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-red-950">
                  Cảnh báo: {RISKY_SELLER.shopName}
                </div>
                <p className="mt-0.5 text-xs font-semibold text-red-700">
                  {RISKY_SELLER.summaryText} — Không nên chuyển khoản thẳng!
                </p>
              </div>
            </div>

            <Card className="border-blue-200 bg-gradient-to-br from-blue-50/50 to-white space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#3B82F6]" />
                <h3 className="text-sm font-extrabold text-[#1A0512]">
                  Bật Giữ tiền an toàn (Mini-Escrow — 480.000đ)
                </h3>
              </div>
              <p className="text-xs text-[#6B7280]">
                Tiền cọc được giữ tạm tại ví trung gian, chỉ giải ngân khi bạn
                xác nhận nhận đủ hàng; hoàn 100% nếu người bán bùng cọc.
              </p>

              {escrowStage === "READY" && (
                <Button
                  variant="ai"
                  size="md"
                  className="w-full"
                  icon={<Lock className="h-4 w-4" />}
                  onClick={() => setEscrowStage("HELD")}
                >
                  Chuyển 480.000đ vào Quỹ Giữ Tiền An Toàn
                </Button>
              )}

              {escrowStage === "HELD" && (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs font-semibold text-blue-900">
                    🔒 Đang giữ an toàn 480.000đ. Người bán chưa thể rút tiền.
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="success"
                      size="sm"
                      icon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => setEscrowStage("RELEASED")}
                    >
                      Đã nhận đủ hàng
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<RotateCcw className="h-4 w-4" />}
                      onClick={() => setEscrowStage("REFUNDED")}
                    >
                      Bùng cọc → Hoàn tiền
                    </Button>
                  </div>
                </div>
              )}

              {escrowStage === "RELEASED" && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800 flex justify-between">
                  <span>✓ Đã giải ngân 480.000đ cho người bán!</span>
                  <button
                    type="button"
                    onClick={() => setEscrowStage("READY")}
                    className="underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {escrowStage === "REFUNDED" && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-bold text-amber-900 flex justify-between">
                  <span>🛡️ Đã hoàn 100% (480.000đ) về ví bạn!</span>
                  <button
                    type="button"
                    onClick={() => setEscrowStage("READY")}
                    className="underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}
            </Card>
          </div>

          <div className="md:col-span-5">
            <QRCard
              bankCode={RISKY_SELLER.bankCode}
              accountNo={RISKY_SELLER.accountNo}
              accountName={RISKY_SELLER.accountName}
              amount={480000}
              orderCode="#SR-88"
            />
          </div>
        </div>
      ) : activeOrder ? (
        <div className="relative overflow-hidden rounded-[32px] border border-pink-100/90 bg-white shadow-[0_20px_50px_-28px_rgba(165,0,100,0.22)]">
          {/* Nền hồng mờ ảo phía trên tạo cảm giác tin cậy & dễ chịu cho khách mua */}
          <div
            aria-hidden="true"
            className="bg-airy-aurora pointer-events-none absolute inset-x-0 top-0 h-72 sm:h-80"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-56 h-24 bg-gradient-to-b from-transparent to-white sm:top-60"
          />

          <div className="relative z-10 p-4 sm:p-6 md:p-7 space-y-5">
            {/* Header tin cậy + trạng thái cửa hàng */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#059669] text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.5)]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold tracking-tight text-[#1F0A16] truncate sm:text-lg">
                      {sellerDisplayName}
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                      Đã xác thực
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#5B4352]">
                    {isLiveMode
                      ? "Thanh toán MoMo / VietQR · Tiền về tự khớp vào đơn"
                      : `Zero-Link xác thực · ${TRUSTED_SELLER.summaryText}`}
                  </p>
                </div>
              </div>
              <StatusBadge status={activeOrder.status} />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
              {/* Left: Chi tiết đơn & Thẻ giao hàng tự hủy */}
              <div className="space-y-4 md:col-span-7">
                <Card className="!rounded-3xl !border-white/90 !bg-white/95 shadow-[0_12px_32px_-18px_rgba(165,0,100,0.18)]">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-pink-100/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#FDF2F8] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#A50064]">
                          {activeOrder.orderCode}
                        </span>
                        <span className="text-xs font-semibold text-[#5B4352]">
                          {activeOrder.buildingOrTable}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-extrabold text-[#1F0A16]">
                        Đơn của bạn ({activeOrder.customerAlias})
                      </h3>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 rounded-2xl bg-[#FBF7F9] p-3.5">
                    {activeOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-[#1F0A16]">
                          <b className="text-[#A50064]">
                            {item.unit ? `${item.qty} ${item.unit}` : `${item.qty}×`}
                          </b>{" "}
                          {item.name.replace(" (?)", "")}
                        </span>
                        <span className="font-bold text-[#1F0A16]">
                          {formatVND(item.qty * item.unitPrice)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-dashed border-[#EADBE3] flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#5B4352]">
                      Tổng thanh toán
                    </span>
                    <span className="text-2xl font-extrabold tracking-tight text-[#A50064]">
                      {formatVND(activeOrder.totalAmount)}
                    </span>
                  </div>
                </Card>

                {/* Ephemeral Delivery Pass (Privacy-by-Design) */}
                <Card className="!rounded-3xl border-emerald-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1F0A16]">
                      <EyeOff className="h-4 w-4 text-[#10B981]" />
                      Thẻ giao hàng tự hủy (chỉ hiện cho shipper)
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#059669] border border-emerald-200">
                      TTL 2 giờ
                    </span>
                  </div>

                  {dState === "PURGED" || activeOrder.status === "DELIVERED" ? (
                    <div className="rounded-2xl bg-slate-100 p-3 text-center text-xs font-bold text-emerald-700 flex items-center justify-center gap-1.5">
                      <Flame className="h-4 w-4 text-[#A50064]" />
                      Đã giao xong — SĐT &amp; số phòng đã tự hủy sạch!
                    </div>
                  ) : dState === "LOCKED" ? (
                    <div className="space-y-2">
                      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs flex justify-between">
                        <span className="text-[#5B4352]">Đã mã hóa:</span>
                        <span className="font-bold text-[#1F0A16]">
                          {maskForDisplay(roomInput, "room")} •{" "}
                          {maskForDisplay(phoneInput, "phone")}
                        </span>
                      </div>
                      <Button
                        variant="success"
                        size="sm"
                        className="w-full !rounded-full"
                        icon={<CheckCircle2 className="h-4 w-4" />}
                        onClick={() => handleConfirmReceivedAndPurge(activeOrder)}
                      >
                        Xác nhận đã nhận hàng → Tự hủy SĐT &amp; phòng
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={roomInput}
                          onChange={(e) => setRoomInput(e.target.value)}
                          placeholder="Tầng / Phòng / Hẻm"
                          className="rounded-2xl border border-[#EADBE3] bg-[#FBF7F9] px-3 py-2 text-xs text-[#1F0A16] outline-none focus:border-[#A50064] focus:bg-white"
                        />
                        <input
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="SĐT nhận hàng"
                          className="rounded-2xl border border-[#EADBE3] bg-[#FBF7F9] px-3 py-2 text-xs text-[#1F0A16] outline-none focus:border-[#A50064] focus:bg-white"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full !rounded-full"
                        icon={<Lock className="h-3.5 w-3.5 text-[#10B981]" />}
                        onClick={() => handleSaveEphemeralPass(activeOrder)}
                      >
                        Lưu Thẻ giao hàng tự hủy
                      </Button>
                    </div>
                  )}
                </Card>
              </div>

              {/* Right: Khung kính mờ chứa mã QR HOẶC Màn chúc mừng có nhãn "Đã trả" nổi lên */}
              <div className="space-y-3 md:col-span-5">
                {activeOrder.status === "PAID" ||
                activeOrder.status === "OVERPAID" ||
                activeOrder.status === "DELIVERED" ? (
                  <div className="glass-airy-strong relative overflow-hidden rounded-[32px] p-6 text-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-emerald-200/50 blur-2xl"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      {/* Minh hoạ món ăn + nhãn "Đã trả" nổi lên */}
                      <div className="relative mb-5 mt-1">
                        <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-[0_14px_32px_-12px_rgba(5,150,105,0.35)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/images/food-comtam.jpg"
                            alt="Đơn hàng đã thanh toán"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="animate-badge-float-up absolute -bottom-2.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-white px-3.5 py-1 text-xs font-extrabold text-[#047857] shadow-[0_10px_24px_-8px_rgba(5,150,105,0.45)]">
                          <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                          Đã trả
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A50064]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Ting! Thanh toán thành công
                      </div>
                      <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[#1F0A16]">
                        {formatVND(activeOrder.paidAmount || activeOrder.totalAmount)}
                      </h3>
                      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#5B4352]">
                        Đơn <b className="font-mono text-[#A50064]">{activeOrder.orderCode}</b> đã tự
                        chuyển sang <b>Đã trả</b> trên màn hình bếp — bạn không cần chụp màn hình.
                      </p>

                      <div className="mt-4 w-full rounded-2xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#065F46]">
                        {sellerDisplayName} đang chuẩn bị món cho bạn ({activeOrder.buildingOrTable})
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <QRCard
                      variant="glass"
                      provider={sellerProvider}
                      bankCode={sellerBankCode}
                      accountNo={sellerAccountNo}
                      accountName={sellerAccountName}
                      amount={Math.max(
                        0,
                        activeOrder.totalAmount - activeOrder.paidAmount
                      )}
                      orderCode={activeOrder.orderCode}
                    />
                    {isLiveMode ? (
                      <div className="rounded-2xl border border-[#F1E4EB] bg-[#FBF7F9] px-4 py-3 text-center text-xs text-[#5B4352]">
                        Quét bằng{" "}
                        <b className="text-[#1F0A16]">
                          {sellerProvider === "MOMO" ? "Ví MoMo" : "app Ngân hàng / MoMo"}
                        </b>{" "}
                        với mã <b className="font-mono text-[#A50064]">{activeOrder.orderCode}</b> —
                        trả xong đơn tự chuyển sang Đã trả, không cần chụp màn hình.
                      </div>
                    ) : (
                      <Button
                        variant="primary"
                        size="lg"
                        className="w-full !rounded-full !bg-[#A50064] !bg-none hover:!bg-[#8A0054] !shadow-[0_12px_28px_-12px_rgba(165,0,100,0.55)]"
                        loading={payingOrderId === activeOrder.id}
                        icon={<Zap className="h-4 w-4" />}
                        onClick={() => handleSimulateCustomerPay(activeOrder)}
                      >
                        {sellerProvider === "MOMO"
                          ? `Giả lập thanh toán MoMo ${formatVND(Math.max(0, activeOrder.totalAmount - activeOrder.paidAmount))}`
                          : `Giả lập thanh toán ${formatVND(Math.max(0, activeOrder.totalAmount - activeOrder.paidAmount))}`}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <Card className="!rounded-3xl text-center py-12 space-y-3">
          <div className="mx-auto h-16 w-16 overflow-hidden rounded-full border-4 border-pink-50 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/food-comtam.jpg"
              alt="Chưa có đơn hàng"
              className="h-full w-full object-cover opacity-85"
            />
          </div>
          <p className="text-xs font-medium text-[#5B4352]">
            Chưa có đơn nào cho tài khoản này. Hãy lên đơn ở tab Đơn hàng trước nhé!
          </p>
        </Card>
      )}
    </div>
  );
}
