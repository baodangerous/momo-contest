"use client";

import React, { useMemo, useRef, useState } from "react";
import { ImagePlus, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AIBadge, PrivacyShieldBadge } from "@/components/ui/StatusBadge";
import { SAMPLE_CONDO_COMMENTS } from "@/lib/demo-data";
import { maskPIIBeforeAI } from "@/lib/privacy";
import type { Order, OrderItem } from "@/types/khop";
import { KitchenSummaryCard } from "./KitchenSummaryCard";
import { OrderCard } from "./OrderCard";
import { ReminderModal } from "./ReminderModal";
import { DatasetToolbar, type DatasetPreset } from "./DatasetToolbar";

interface CondoGateViewProps {
  orders: Order[];
  onOrdersParsed: (orders: Order[]) => void;
  onOrderUpdated: (order: Order) => void;
  onOpenBuyerLink: (order: Order) => void;
}

const DEMO_WEBHOOK_KEY =
  process.env.NEXT_PUBLIC_DEMO_WEBHOOK_KEY || "momo-tinting-webhook-secret-2026";

export function CondoGateView({
  orders,
  onOrdersParsed,
  onOrderUpdated,
  onOpenBuyerLink,
}: CondoGateViewProps) {
  const [rawInput, setRawInput] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [loadingPreset, setLoadingPreset] = useState<DatasetPreset | null>(null);
  const [isStorming, setIsStorming] = useState(false);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [reminderOrder, setReminderOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const privacyPreview = useMemo(() => maskPIIBeforeAI(rawInput), [rawInput]);

  const groupedByBuilding = useMemo(() => {
    const groups = new Map<string, Order[]>();
    for (const o of orders) {
      const key = o.buildingOrTable || "Sảnh S1";
      groups.set(key, [...(groups.get(key) ?? []), o]);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }, [orders]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setImagePreview(dataUrl);
      setImageMime(file.type || "image/png");
    };
    reader.readAsDataURL(file);
  };

  const runParse = async (textToParse: string) => {
    if (!textToParse.trim() && !imagePreview) return;
    setIsParsing(true);
    try {
      const { maskedText, totalMasked } = maskPIIBeforeAI(textToParse);
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateType: "CONDO",
          maskedText,
          imageBase64: imagePreview ? imagePreview.split(",")[1] : undefined,
          imageMimeType: imageMime ?? undefined,
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders)) {
        onOrdersParsed(data.orders);
        showToast(
          `AI đã bóc ${data.orders.length} đơn (ẩn danh ${totalMasked} thông tin PII)`
        );
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleOneClickDemo = () => {
    setRawInput(SAMPLE_CONDO_COMMENTS);
    runParse(SAMPLE_CONDO_COMMENTS);
  };

  const handleLoadPreset = async (preset: DatasetPreset) => {
    setLoadingPreset(preset);
    try {
      const res = await fetch(`/api/datasets?preset=${preset}`);
      const data = await res.json();
      if (data.ok && data.text) {
        setRawInput(data.text);
        await runParse(data.text);
      }
    } finally {
      setLoadingPreset(null);
    }
  };

  const handleRunWebhookStorm = async () => {
    const unpaid = orders.filter((o) => o.status === "PENDING").slice(0, 10);
    if (unpaid.length === 0) return;
    setIsStorming(true);
    let exact = 0;
    let partial = 0;
    try {
      for (let i = 0; i < unpaid.length; i++) {
        const ord = unpaid[i];
        const isShort = i === 2; // 1 deliberate shortfall to show red alert
        const amount = isShort
          ? Math.max(5000, ord.totalAmount - 15000)
          : ord.totalAmount;
        const sender = isShort ? "TRAN VAN B" : "NGUYEN THI HOA";
        const res = await fetch("/api/webhook/payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": DEMO_WEBHOOK_KEY,
          },
          body: JSON.stringify({
            provider: i % 2 === 0 ? "SEPAY" : "CASSO",
            orderCode: ord.orderCode,
            transferAmount: amount,
            content: `${sender} CK ${ord.orderCode.replace("#", "")}`,
            senderName: sender,
          }),
        });
        const data = await res.json();
        if (data.ok && data.order) {
          onOrderUpdated(data.order);
          if (data.reconciliation?.matchStatus === "SHORTFALL") partial++;
          else exact++;
        }
      }
      showToast(`Bão Webhook hoàn tất: ${exact} khớp đủ, ${partial} chuyển thiếu`);
    } finally {
      setIsStorming(false);
    }
  };

  const handleSimulateBankTransfer = async (order: Order) => {
    setSimulatingId(order.id);
    try {
      const sender =
        order.customerAlias === "Mèo Ú" ? "NGUYEN THI HOA" : "NGUYEN VAN A";
      const res = await fetch("/api/webhook/payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": DEMO_WEBHOOK_KEY,
        },
        body: JSON.stringify({
          provider: "SEPAY",
          orderCode: order.orderCode,
          transferAmount: order.totalAmount - order.paidAmount,
          content: `${sender} CK ${order.orderCode.replace("#", "")}`,
          senderName: sender,
        }),
      });
      const data = await res.json();
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(
          `Đã khớp ${order.orderCode} từ ${sender} (${data.reconciliation.label})`
        );
      }
    } finally {
      setSimulatingId(null);
    }
  };

  const handleUpdateItem = (
    orderId: string,
    itemId: string,
    patch: Partial<OrderItem>
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const nextItems = target.items.map((it) =>
      it.id === itemId ? { ...it, ...patch } : it
    );
    const nextOrder: Order = {
      ...target,
      items: nextItems,
      confidenceMin: Math.min(...nextItems.map((i) => i.confidence)),
      totalAmount: nextItems.reduce((s, i) => s + i.qty * i.unitPrice, 0),
    };
    onOrderUpdated(nextOrder);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Comment & Screenshot Input */}
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <AIBadge label="Cổng 1 • Bóc Comment AI" />
              <PrivacyShieldBadge count={privacyPreview.totalMasked} />
            </div>
          </div>

          <Button
            variant="ai"
            size="md"
            className="w-full mb-2.5"
            loading={isParsing}
            icon={<Wand2 className="h-4 w-4" />}
            onClick={handleOneClickDemo}
          >
            Dán mẫu 10 comment cơm tấm (1-Click Demo)
          </Button>

          <div className="mb-3">
            <DatasetToolbar
              loadingPreset={loadingPreset}
              isStorming={isStorming}
              unpaidCount={orders.filter((o) => o.status === "PENDING").length}
              onLoadPreset={handleLoadPreset}
              onRunWebhookStorm={handleRunWebhookStorm}
            />
          </div>

          <textarea
            rows={7}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="Dán comment Zalo/Facebook cư dân vào đây (SĐT & số phòng tự động ẩn danh trước khi gửi AI)..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#111827] outline-none focus:border-[#A50064] focus:bg-white transition"
          />

          {privacyPreview.totalMasked > 0 && (
            <div className="mt-2 rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900">
              <span className="font-bold">Bảo mật PII Client-Side:</span> Đã che{" "}
              <b>{privacyPreview.phoneCount} SĐT</b> &{" "}
              <b>{privacyPreview.roomCount} số phòng</b> thành{" "}
              <code className="rounded bg-white px-1">[PHONE_MASKED]</code> /{" "}
              <code className="rounded bg-white px-1">[ROOM_MASKED]</code> trước
              khi gọi Gemini.
            </div>
          )}

          {imagePreview && (
            <div className="mt-2 relative overflow-hidden rounded-xl border border-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreview}
                alt="Screenshot"
                className="max-h-36 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                className="absolute right-2 top-2 rounded-lg bg-slate-900/70 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
              >
                Xóa ảnh
              </button>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <Button
              variant="outline"
              size="md"
              icon={<ImagePlus className="h-4 w-4" />}
              onClick={() => fileRef.current?.click()}
            >
              Tải ảnh
            </Button>
            <Button
              variant="primary"
              size="md"
              className="flex-1"
              loading={isParsing}
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => runParse(rawInput)}
            >
              Bóc đơn & Tạo mã
            </Button>
          </div>
        </Card>

        {toast && (
          <div className="rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white shadow-md">
            ✓ {toast}
          </div>
        )}
      </div>

      {/* Right: Kitchen Summary + Lobby Order Cards */}
      <div className="space-y-4 lg:col-span-7">
        <KitchenSummaryCard orders={orders} />

        {isParsing ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl bg-blue-50 border border-[#5CA9FB]/40 px-3.5 py-2 text-xs font-bold text-[#3B82F6]">
              <span className="animate-twinkle text-sm">✦</span>
              <span>Tin Ting AI đang bóc tách đơn &amp; gom sảnh...</span>
              <span className="animate-twinkle-delayed text-xs">✦</span>
            </div>
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-28 rounded-2xl animate-shimmer border border-slate-200/60"
              />
            ))}
          </div>
        ) : (
          groupedByBuilding.map(([building, list]) => (
            <div key={building} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
                  {building} ({list.length} đơn)
                </h4>
                <span className="text-[11px] text-amber-700 font-medium">
                  Màu vàng = AI nghi ngờ, chạm để sửa
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {list.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isSimulating={simulatingId === order.id}
                    onSimulateBankTransfer={handleSimulateBankTransfer}
                    onOpenPaymentLink={onOpenBuyerLink}
                    onOpenReminder={setReminderOrder}
                    onUpdateItem={handleUpdateItem}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      <ReminderModal
        order={reminderOrder}
        onClose={() => setReminderOrder(null)}
      />
    </div>
  );
}

