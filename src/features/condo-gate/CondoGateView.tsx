"use client";

import React, { useMemo, useState } from "react";
import { Bot, Layers, MessageSquareText, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AIBadge, PrivacyShieldBadge } from "@/components/ui/StatusBadge";
import { SAMPLE_CONDO_COMMENTS } from "@/lib/demo-data";
import { MERCHANT_PROFILES } from "@/lib/merchant-agent";
import type { ExtractedFileData } from "@/lib/multidata-parser";
import { maskPIIBeforeAI } from "@/lib/privacy";
import type {
  AgentAnalysisMeta,
  MerchantProfileId,
  Order,
  OrderItem,
} from "@/types/khop";
import { KitchenSummaryCard } from "./KitchenSummaryCard";
import { MultiDataDropzone } from "./MultiDataDropzone";
import { OrderCard } from "./OrderCard";
import { ReminderModal } from "./ReminderModal";
import type { DatasetPreset } from "./DatasetToolbar";

interface CondoGateViewProps {
  orders: Order[];
  onOrdersParsed: (orders: Order[]) => void;
  onOrderUpdated: (order: Order) => void;
  onOpenBuyerLink: (order: Order) => void;
}

const DEMO_WEBHOOK_KEY =
  process.env.NEXT_PUBLIC_DEMO_WEBHOOK_KEY || "momo-tinting-webhook-secret-2026";

const PRESETS: Array<{ id: DatasetPreset; label: string }> = [
  { id: "comtam_10", label: "10 Cơm tấm" },
  { id: "ktx_30", label: "30 KTX ĐHQG" },
  { id: "comtam_50", label: "50 Cao điểm" },
  { id: "stress_100", label: "100 Stress-Test" },
];

export function CondoGateView({
  orders,
  onOrdersParsed,
  onOrderUpdated,
  onOpenBuyerLink,
}: CondoGateViewProps) {
  const [inputMode, setInputMode] = useState<"TEXT" | "MULTIDATA">("TEXT");
  const [merchantProfile, setMerchantProfile] =
    useState<MerchantProfileId>("AUTO");
  const [agentMeta, setAgentMeta] = useState<AgentAnalysisMeta | null>(null);
  const [rawInput, setRawInput] = useState("");
  const [activeFile, setActiveFile] = useState<ExtractedFileData | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [loadingPreset, setLoadingPreset] = useState<DatasetPreset | null>(null);
  const [isStorming, setIsStorming] = useState(false);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [reminderOrder, setReminderOrder] = useState<Order | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>("ALL");
  const [toast, setToast] = useState<string | null>(null);

  const privacyPreview = useMemo(() => maskPIIBeforeAI(rawInput), [rawInput]);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) set.add(o.buildingOrTable || "Sảnh S1");
    return Array.from(set).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeFilter === "ALL") return orders;
    if (activeFilter === "LOW_CONF")
      return orders.filter((o) => o.confidenceMin < 0.8);
    if (activeFilter === "UNPAID")
      return orders.filter((o) => o.status === "PENDING" || o.status === "PARTIAL");
    if (activeFilter === "PAID")
      return orders.filter(
        (o) =>
          o.status === "PAID" ||
          o.status === "OVERPAID" ||
          o.status === "DELIVERED"
      );
    return orders.filter((o) => (o.buildingOrTable || "Sảnh S1") === activeFilter);
  }, [orders, activeFilter]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const runParse = async (
    textToParse: string,
    overrideFile?: ExtractedFileData | null,
    overrideProfile?: MerchantProfileId
  ) => {
    const fileObj = overrideFile !== undefined ? overrideFile : activeFile;
    const profileToUse = overrideProfile ?? merchantProfile;
    const combinedText = textToParse || fileObj?.textContent || "";
    const isImg = fileObj?.kind === "IMAGE" && fileObj.base64Data;
    const isAudio = fileObj?.kind === "AUDIO" && fileObj.base64Data;

    if (!combinedText.trim() && !isImg && !isAudio) return;
    setIsParsing(true);
    try {
      const { maskedText, totalMasked } = maskPIIBeforeAI(combinedText);
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateType: "CONDO",
          merchantProfile: profileToUse,
          maskedText,
          imageBase64: isImg ? fileObj.base64Data!.split(",")[1] : undefined,
          imageMimeType: isImg ? fileObj.mimeType : undefined,
          audioBase64: isAudio ? fileObj.base64Data!.split(",")[1] : undefined,
          audioMimeType: isAudio ? fileObj.mimeType : undefined,
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders)) {
        onOrdersParsed(data.orders);
        if (data.agentMeta) setAgentMeta(data.agentMeta);
        setActiveFilter("ALL");
        const detectedLabel = data.agentMeta
          ? ` [${data.agentMeta.profileName}]`
          : "";
        showToast(
          fileObj
            ? `AI Agent [${fileObj.kind}]${detectedLabel} đã bóc ${data.orders.length} đơn`
            : `AI Agent${detectedLabel} đã bóc ${data.orders.length} đơn (ẩn danh ${totalMasked} PII)`
        );
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleSelectMerchantProfile = (id: MerchantProfileId) => {
    setMerchantProfile(id);
    if (id !== "AUTO") {
      const sample = MERCHANT_PROFILES[id].sampleComments;
      setInputMode("TEXT");
      setRawInput(sample);
      runParse(sample, null, "AUTO"); // Let AUTO agent prove it auto-detects the domain & units!
    }
  };

  const handleDataExtracted = (extracted: ExtractedFileData) => {
    setActiveFile(extracted);
    setInputMode("MULTIDATA");
    if (extracted.textContent) {
      setRawInput(extracted.textContent);
    }
    runParse(extracted.textContent || "", extracted);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = () => {
          handleDataExtracted({
            kind: "IMAGE",
            fileName: "pasted-screenshot.png",
            base64Data: String(reader.result || ""),
            mimeType: file.type || "image/png",
          });
        };
        reader.readAsDataURL(file);
        return;
      }
    }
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
        const isShort = i === 2;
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
    onOrderUpdated({
      ...target,
      items: nextItems,
      confidenceMin: Math.min(...nextItems.map((i) => i.confidence)),
      totalAmount: nextItems.reduce((s, i) => s + i.qty * i.unitPrice, 0),
    });
  };

  const lowConfCount = orders.filter((o) => o.confidenceMin < 0.8).length;
  const unpaidCount = orders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  ).length;
  const paidCount = orders.length - unpaidCount;

  return (
    <div className="space-y-5">
      {/* Row 1: Balanced 2-Card Bento Top Section (Equal Height on Desktop) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        {/* Left Bento: AI Input (Text + Vision Screenshot Dropzone) */}
        <Card className="lg:col-span-6 flex flex-col justify-between">
          <div onPaste={handlePaste}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <AIBadge label="Cổng 1 • Bóc Đơn AI" />
                <PrivacyShieldBadge count={privacyPreview.totalMasked} />
              </div>

              {/* Input Mode Switcher: Text vs Screenshot Vision AI */}
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setInputMode("TEXT")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    inputMode === "TEXT"
                      ? "bg-white text-[#A50064] shadow-2xs"
                      : "text-[#6B7280] hover:text-[#1A0512]"
                  }`}
                >
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Tin nhắn
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("MULTIDATA")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    inputMode === "MULTIDATA"
                      ? "bg-white text-[#3B82F6] shadow-2xs"
                      : "text-[#6B7280] hover:text-[#1A0512]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Đa dữ liệu (Ảnh/Audio/CSV/JSON)
                </button>
              </div>
            </div>

            {/* Adaptive AI Agent Shop & Unit Selector */}
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3B82F6]">
                <Bot className="h-3.5 w-3.5" />
                Chỗ bán:
              </span>
              {(
                [
                  { id: "AUTO", label: "✦ Tự nhận diện" },
                  { id: "FOOD_BOX", label: "Cơm (hộp/mẹt)" },
                  { id: "DRINK_CAFE", label: "Trà sữa (ly/chai)" },
                  { id: "FRUIT_PRODUCE", label: "Trái cây (kg/trái)" },
                  { id: "SNACK_GROCERY", label: "Ăn vặt (hũ/chục)" },
                ] as Array<{ id: MerchantProfileId; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMerchantProfile(m.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    merchantProfile === m.id
                      ? "bg-[#3B82F6] text-white shadow-2xs"
                      : "bg-slate-100 text-[#4B5563] hover:bg-blue-50 hover:text-[#3B82F6]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {inputMode === "MULTIDATA" ? (
              <MultiDataDropzone
                activeFile={activeFile}
                isParsing={isParsing}
                onDataExtracted={handleDataExtracted}
                onClear={() => setActiveFile(null)}
              />
            ) : (
              <>
                {/* Compact 1-row Dataset Presets */}
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6B7280] mr-0.5">
                    Kho mẫu:
                  </span>
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={loadingPreset !== null}
                      onClick={() => handleLoadPreset(p.id)}
                      className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-2.5 py-1 text-[11px] font-bold text-[#1E3A8A] hover:bg-blue-100/70 transition cursor-pointer disabled:opacity-50"
                    >
                      {loadingPreset === p.id ? "Đang nạp..." : p.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Dán comment Zalo/Facebook cư dân, KTX, khu trọ — hoặc Ctrl+V dán thẳng ảnh chụp màn hình vào đây..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#1A0512] outline-none focus:border-[#A50064] focus:bg-white transition resize-none"
                />

                {privacyPreview.totalMasked > 0 && (
                  <div className="mt-2 rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-900">
                    <b>PII Shield:</b> Đã che{" "}
                    <b>{privacyPreview.phoneCount} SĐT</b> &amp;{" "}
                    <b>{privacyPreview.roomCount} phòng/tầng/hẻm</b> trước khi
                    gọi AI.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Wand2 className="h-3.5 w-3.5 text-[#3B82F6]" />}
              onClick={() => {
                setInputMode("TEXT");
                setRawInput(SAMPLE_CONDO_COMMENTS);
                runParse(SAMPLE_CONDO_COMMENTS);
              }}
            >
              Mẫu 10 đơn
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              loading={isParsing}
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => runParse(rawInput)}
            >
              {inputMode === "MULTIDATA"
                ? "Phân tích lại tệp đa dữ liệu"
                : "Bóc đơn & Tạo mã"}
            </Button>
          </div>
        </Card>

        {/* Right Bento: Kitchen Summary + KPIs + Webhook Storm */}
        <div className="lg:col-span-6">
          <KitchenSummaryCard
            orders={orders}
            isStorming={isStorming}
            onRunWebhookStorm={handleRunWebhookStorm}
          />
        </div>
      </div>

      {agentMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-blue-50 via-white to-pink-50/60 border border-[#5CA9FB]/45 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6] px-2.5 py-0.5 text-[11px] font-bold text-white">
              <Bot className="h-3.5 w-3.5" />
              {agentMeta.autoDetected ? "AI Agent Tự nhận diện" : "Chế độ"}
            </span>
            <span className="font-extrabold text-[#1A0512]">
              {agentMeta.profileName}
            </span>
            <span className="text-[#6B7280] hidden sm:inline">
              • {agentMeta.venueHint}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#6B7280]">
              Đơn vị:
            </span>
            {agentMeta.detectedUnits.map((u) => (
              <span
                key={u}
                className="rounded-md bg-white border border-blue-200 px-2 py-0.5 font-mono text-[11px] font-bold text-[#3B82F6]"
              >
                {u}
              </span>
            ))}
          </div>
        </div>
      )}

      {toast && (
        <div className="rounded-xl bg-[#1A0512] px-4 py-2.5 text-xs font-semibold text-white shadow-md flex items-center justify-between">
          <span>✓ {toast}</span>
        </div>
      )}

      {/* Row 2: Horizontal Lobby & Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: `Tất cả (${orders.length})` },
            ...buildings.map((b) => ({
              id: b,
              label: `${b} (${orders.filter((o) => (o.buildingOrTable || "Sảnh S1") === b).length})`,
            })),
            { id: "UNPAID", label: `Chưa trả / Thiếu (${unpaidCount})` },
            { id: "PAID", label: `Đã trả (${paidCount})` },
            ...(lowConfCount > 0
              ? [{ id: "LOW_CONF", label: `Cần sửa (${lowConfCount})` }]
              : []),
          ].map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setActiveFilter(pill.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  active
                    ? pill.id === "UNPAID"
                      ? "bg-[#EF4444] text-white shadow-xs"
                      : "bg-[#A50064] text-white shadow-xs"
                    : pill.id === "UNPAID" && unpaidCount > 0
                      ? "bg-rose-50 text-[#E11D48] border border-rose-300 hover:bg-rose-100"
                      : pill.id === "LOW_CONF"
                        ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                        : "bg-white text-[#6B7280] border border-slate-200 hover:text-[#1A0512]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-medium text-amber-700">
          Thẻ màu vàng = AI nghi ngờ, chạm vào món để sửa nhanh
        </span>
      </div>

      {/* Row 3: Full-Width Responsive 3-Column Order Grid (Zero Empty Void!) */}
      {isParsing ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-blue-50 border border-[#5CA9FB]/40 px-3.5 py-2 text-xs font-bold text-[#3B82F6]">
            <span className="animate-twinkle text-sm">✦</span>
            <span>
              Tin Ting AI đang bóc tách đơn &amp; gom theo điểm nhận (Sảnh / Rào
              cổng / Tòa)...
            </span>
            <span className="animate-twinkle-delayed text-xs">✦</span>
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((k) => (
              <div
                key={k}
                className="h-36 rounded-2xl animate-shimmer border border-slate-200/60"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredOrders.map((order) => (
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
      )}

      <ReminderModal
        order={reminderOrder}
        onClose={() => setReminderOrder(null)}
      />
    </div>
  );
}
