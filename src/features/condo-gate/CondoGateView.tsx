"use client";

import { toServerSnapshot } from "@/lib/order-snapshot";
import React, { useCallback, useMemo, useState } from "react";
import {
  Bot,
  ChevronDown,
  FlaskConical,
  Landmark,
  Layers,
  MessageSquareText,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { normalizeCustomerKey } from "@/lib/core-engine";
import { attachSourceImages } from "@/lib/image-crop";
import { maskPIIBeforeAI, restoreOriginalComments } from "@/lib/privacy";
import type {
  AgentAnalysisMeta,
  CustomerFlag,
  Order,
  OrderBatch,
  OrderBatchKind,
  OrderItem,
  PaymentTransaction,
} from "@/types/khop";
import type { DatasetPreset } from "./input-sources";
import {
  BankConnectModal,
  type BankConnectionConfig,
} from "./BankConnectModal";
import { BulkReminderModal } from "./BulkReminderModal";
import { KitchenSummaryCard } from "./KitchenSummaryCard";
import { OrderCard } from "./OrderCard";
import { OrderInputCard, type ParseRequest } from "./OrderInputCard";
import { ReminderModal } from "./ReminderModal";
import { SendQRModal } from "./SendQRModal";
import { UnmatchedQueueCard } from "./UnmatchedQueueCard";

export const ALL_BATCHES = "ALL";

interface CondoGateViewProps {
  orders: Order[];
  unmatchedTransactions: PaymentTransaction[];
  bankConfig: BankConnectionConfig;
  onBankConfigChange: (next: BankConnectionConfig) => void;
  onUnmatchedAdded: (tx: PaymentTransaction) => void;
  onUnmatchedAssigned: (txId: string, updatedOrder: Order) => void;
  activeBatchId: string;
  onSelectBatch: (batchId: string) => void;
  onOrdersParsed: (orders: Order[], batch: OrderBatch) => void;
  onOrderUpdated: (order: Order) => void;
  customerFlags: CustomerFlag[];
  onFlagsChanged: (flags: CustomerFlag[]) => void;
}


const BATCH_ICON: Record<OrderBatchKind, React.ReactNode> = {
  DEMO: <Sparkles className="h-3.5 w-3.5" />,
  POST: <Users className="h-3.5 w-3.5" />,
  PASTE: <MessageSquareText className="h-3.5 w-3.5" />,
  FILE: <Paperclip className="h-3.5 w-3.5" />,
  SAMPLE: <Wand2 className="h-3.5 w-3.5" />,
};

type StatusFilter =
  | "ALL"
  | "PENDING"
  | "PARTIAL"
  | "PAID"
  | "LOW_CONF"
  | "RISK"
  | "BOOMED";

const isPaidStatus = (o: Order) =>
  o.status === "PAID" || o.status === "OVERPAID" || o.status === "DELIVERED";

const QUICK_TRY_SAMPLE =
  "Mèo Ú: Sảnh S2 tầng 12 p.1204 1 hộp sườn bì chả + 1 trứng ốp la không hành, sdt 0912345678\nTuấn Anh: Rào cổng sau Khu B 1 phần đặc biệt như cũ (chưa rõ có trứng)";

export function CondoGateView({
  orders,
  unmatchedTransactions,
  bankConfig,
  onBankConfigChange,
  onUnmatchedAdded,
  onUnmatchedAssigned,
  activeBatchId,
  onSelectBatch,
  onOrdersParsed,
  onOrderUpdated,
  customerFlags,
  onFlagsChanged,
}: CondoGateViewProps) {
  const [agentMeta, setAgentMeta] = useState<AgentAnalysisMeta | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isStorming, setIsStorming] = useState(false);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [reminderOrder, setReminderOrder] = useState<Order | null>(null);
  const [bulkReminderOpen, setBulkReminderOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [qrOrder, setQrOrder] = useState<Order | null>(null);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [zoneFilter, setZoneFilter] = useState<string>("ALL");
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [quickTryText, setQuickTryText] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [inputOpen, setInputOpen] = useState(false);
  const closeInput = useCallback(() => setInputOpen(false), []);

  const flagByKey = useMemo(
    () => new Map(customerFlags.map((f) => [f.customerKey, f])),
    [customerFlags]
  );
  const flagFor = (order: Order) =>
    flagByKey.get(normalizeCustomerKey(order.customerAlias));

  const batches = useMemo(() => {
    const map = new Map<string, OrderBatch & { count: number }>();
    for (const o of orders) {
      const id = o.batchId ?? "other";
      const cur = map.get(id);
      if (cur) cur.count += 1;
      else
        map.set(id, {
          id,
          label: o.batchLabel ?? "Đơn hôm nay",
          kind: o.batchKind ?? "PASTE",
          count: 1,
        });
    }
    return Array.from(map.values());
  }, [orders]);

  const batchOrders = useMemo(
    () =>
      activeBatchId === ALL_BATCHES
        ? orders
        : orders.filter((o) => (o.batchId ?? "other") === activeBatchId),
    [orders, activeBatchId]
  );

  const zones = useMemo(
    () => Array.from(new Set(batchOrders.map((o) => o.buildingOrTable))).sort(),
    [batchOrders]
  );

  const isRisky = (o: Order) =>
    o.status !== "BOOMED" && flagByKey.has(normalizeCustomerKey(o.customerAlias));

  const visibleOrders = useMemo(() => {
    let list = batchOrders;
    if (zoneFilter !== "ALL")
      list = list.filter((o) => o.buildingOrTable === zoneFilter);
    switch (statusFilter) {
      case "PENDING":
        return list.filter((o) => o.status === "PENDING");
      case "PARTIAL":
        return list.filter((o) => o.status === "PARTIAL");
      case "PAID":
        return list.filter(isPaidStatus);
      case "LOW_CONF":
        return list.filter((o) => o.confidenceMin < 0.8 && o.status !== "BOOMED");
      case "RISK":
        return list.filter(isRisky);
      case "BOOMED":
        return list.filter((o) => o.status === "BOOMED");
      default:
        return list;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchOrders, statusFilter, zoneFilter, flagByKey]);

  const counts = {
    all: batchOrders.length,
    pending: batchOrders.filter((o) => o.status === "PENDING").length,
    partial: batchOrders.filter((o) => o.status === "PARTIAL").length,
    paid: batchOrders.filter(isPaidStatus).length,
    lowConf: batchOrders.filter(
      (o) => o.confidenceMin < 0.8 && o.status !== "BOOMED"
    ).length,
    risk: batchOrders.filter(isRisky).length,
    boomed: batchOrders.filter((o) => o.status === "BOOMED").length,
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const runParse = async (req: ParseRequest) => {
    const fileObj = req.file;
    const combinedText = req.text || fileObj?.textContent || "";
    const isImg = fileObj?.kind === "IMAGE" && fileObj.base64Data;
    const isAudio = fileObj?.kind === "AUDIO" && fileObj.base64Data;
    if (!combinedText.trim() && !isImg && !isAudio) return;

    const batch: OrderBatch = {
      id: `${req.batchKind.toLowerCase()}-${Date.now()}`,
      label: req.batchLabel,
      kind: req.batchKind,
    };

    setIsParsing(true);
    try {
      const { maskedText, tokenMap } = maskPIIBeforeAI(combinedText);
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateType: "CONDO",
          merchantProfile: req.profile,
          maskedText,
          batch,
          imageBase64: isImg ? fileObj.base64Data!.split(",")[1] : undefined,
          imageMimeType: isImg ? fileObj.mimeType : undefined,
          audioBase64: isAudio ? fileObj.base64Data!.split(",")[1] : undefined,
          audioMimeType: isAudio ? fileObj.mimeType : undefined,
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders)) {
        let parsedOrders: Order[] = restoreOriginalComments(
          data.orders,
          tokenMap
        );
        if (isImg) {
          parsedOrders = await attachSourceImages(
            parsedOrders,
            fileObj.base64Data!
          );
        }
        onOrdersParsed(parsedOrders, batch);
        if (data.agentMeta) setAgentMeta(data.agentMeta);
        setStatusFilter("ALL");
        setZoneFilter("ALL");
<<<<<<< HEAD
        const engineNote =
          data.engine === "groq"
            ? " · AI Groq"
            : data.engine === "gemini"
              ? " · AI Gemini"
              : data.aiFallback
                ? " · AI đang bận, đã dùng bộ bóc dự phòng"
                : " · bộ bóc dự phòng";
        showToast(`Đã bóc ${data.orders.length} đơn mới vào đợt “${batch.label}”${engineNote}`);
=======
        showToast(
          `Đã tách ${data.orders.length} đơn mới vào “${batch.label}” (ẩn SĐT/phòng khách an toàn)`
        );
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleQuickTrySubmit = async (textOverride?: string) => {
    const text = (textOverride ?? quickTryText).trim();
    if (!text) return;
    await runParse({
      text,
      file: null,
      profile: "AUTO",
      batchLabel: "Dán thử ngay",
      batchKind: "PASTE",
    });
    setQuickTryText("");
    setShowOnboarding(false);
  };

  const handleLoadDataset = async (preset: DatasetPreset, label: string) => {
    setIsParsing(true);
    try {
      const res = await fetch(`/api/datasets?preset=${preset}`);
      const data = await res.json();
      if (data.ok && data.text) {
        await runParse({
          text: data.text,
          file: null,
          profile: "AUTO",
          batchLabel: label,
          batchKind: "SAMPLE",
        });
      }
    } finally {
      setIsParsing(false);
    }
  };

  const postJSON = async (url: string, body: unknown) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };

<<<<<<< HEAD
  const sendWebhook = (order: Order, amount: number, sender: string, provider: string) =>
    fetch("/api/demo/simulate-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
=======
  const sendWebhook = (
    order: Order | null,
    amount: number,
    sender: string,
    provider: string,
    customContent?: string
  ) =>
    fetch("/api/webhook/payment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": DEMO_WEBHOOK_KEY,
      },
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
      body: JSON.stringify({
        order: toServerSnapshot(order),
        provider,
        orderCode: order?.orderCode,
        transferAmount: amount,
        content:
          customContent ?? `${sender} TINTING ${order?.orderCode.replace("#", "") ?? ""}`,
        senderName: sender,
      }),
    }).then((r) => r.json());

  const handleRunWebhookStorm = async () => {
    const unpaid = batchOrders.filter((o) => o.status === "PENDING").slice(0, 10);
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
        const data = await sendWebhook(
          ord,
          amount,
          sender,
          i % 2 === 0 ? "SEPAY" : "CASSO"
        );
        if (data.ok && data.order) {
          onOrderUpdated(data.order);
          if (data.reconciliation?.matchStatus === "SHORTFALL") partial++;
          else exact++;
        }
      }
      showToast(
        `Chế độ Demo: ${exact} đơn khớp đủ, ${partial} đơn chuyển thiếu`
      );
    } finally {
      setIsStorming(false);
    }
  };

  const handleSimulateUnmatched = async () => {
    setIsStorming(true);
    try {
      const target = batchOrders.find((o) => o.status === "PENDING") ?? batchOrders[0];
      const amount = target ? target.totalAmount : 55000;
      const data = await sendWebhook(
        null,
        amount,
        "LE THI MINH",
        "SEPAY",
        "LE THI MINH CHUYEN TIEN COM TRUA"
      );
      if (data.ok && data.transaction) {
        onUnmatchedAdded(data.transaction);
        showToast("Có 1 khoản tiền về sai nội dung — đã đưa vào hàng chờ gán tay");
      }
    } finally {
      setIsStorming(false);
    }
  };

  const handleAssignUnmatched = async (txId: string, orderId: string) => {
    const data = await postJSON("/api/orders", {
      action: "assign_unmatched",
      txId,
      orderId,
    });
    if (data.ok && data.order) {
      onUnmatchedAssigned(txId, data.order);
      showToast(
        `Đã gán tiền vào đơn ${data.order.orderCode} (${data.reconciliation?.label ?? "Đã khớp"})`
      );
    }
  };

  const handleSimulateBankTransfer = async (order: Order) => {
    setSimulatingId(order.id);
    try {
      const sender =
        order.customerAlias === "Mèo Ú" ? "NGUYEN THI HOA" : "NGUYEN VAN A";
      const data = await sendWebhook(
        order,
        order.totalAmount - order.paidAmount,
        sender,
        "SEPAY"
      );
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(
          `Demo tiền về ${order.orderCode} từ ${sender} (${data.reconciliation.label})`
        );
      }
    } finally {
      setSimulatingId(null);
    }
  };

  const handleCollectCash = async (order: Order) => {
    setCollectingId(order.id);
    try {
      const data = await postJSON("/api/orders", {
        action: "collect_cash",
        orderId: order.id,
<<<<<<< HEAD
        order: toServerSnapshot(order),
=======
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
      });
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(
          `Đã ghi nhận tiền mặt ${order.orderCode} (${order.customerAlias})`
        );
      }
    } finally {
      setCollectingId(null);
    }
  };

  const handleMarkBoom = async (order: Order, note: string) => {
    setBusyId(order.id);
    try {
      const data = await postJSON("/api/customers", {
        action: "mark_boom",
        orderId: order.id,
        order: toServerSnapshot(order),
        flags: customerFlags,
        note,
      });
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        onFlagsChanged(data.flags);
        showToast(
          `Đã lưu cảnh báo: ${order.customerAlias} bom ${data.flag.boomCount} đơn`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkDelivered = async (order: Order) => {
    setBusyId(order.id);
    try {
      const data = await postJSON("/api/orders", {
        action: "mark_delivered",
        orderId: order.id,
<<<<<<< HEAD
        order: toServerSnapshot(order),
=======
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
      });
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(`Đã giao ${order.orderCode}, phòng & SĐT đã tự hủy`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateFlagNote = async (customerKey: string, note: string) => {
    const data = await postJSON("/api/customers", {
      action: "update_note",
      customerKey,
      note,
<<<<<<< HEAD
      flags: customerFlags,
=======
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
    });
    if (data.ok) onFlagsChanged(data.flags);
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

  const primaryPills: Array<{
    id: StatusFilter;
    label: string;
    count: number;
    tone?: "red" | "amber" | "rose";
  }> = [
    { id: "ALL", label: "Hôm nay", count: counts.all },
    { id: "PENDING", label: "Chưa trả", count: counts.pending, tone: "rose" },
    { id: "PARTIAL", label: "Thiếu tiền", count: counts.partial, tone: "red" },
    { id: "PAID", label: "Đã trả", count: counts.paid },
    { id: "LOW_CONF", label: "Cần chọn giúp", count: counts.lowConf, tone: "amber" },
  ];

  const unpaidQueue = batchOrders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  );

  return (
    <div className="space-y-4">
      {/* Onboarding 1-Screen Try-It Box ("Dán thử 1 đoạn comment của bạn trong 10 giây") */}
      {showOnboarding && (
        <div className="rounded-2xl border border-pink-200 bg-gradient-to-r from-white via-pink-50/40 to-blue-50/40 p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#A50064] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  Thử ngay trong 10 giây
                </span>
                <h3 className="text-sm font-extrabold text-[#1A0512]">
                  Dán thử 1 đoạn comment nhóm chat của bạn → ra danh sách nấu &amp; QR thu tiền
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#6B7280]">
                1. Dán comment khách đặt · 2. Chọn nhanh món chưa rõ · 3. Tiền về tự đánh dấu Đã trả
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOnboarding(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white cursor-pointer"
              title="Thu gọn hướng dẫn"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={quickTryText}
              onChange={(e) => setQuickTryText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleQuickTrySubmit()}
              placeholder="VD: Mèo Ú: Sảnh S2 1 hộp sườn bì không hành, Tuấn Anh: 1 đặc biệt như cũ..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#A50064]"
            />
            <div className="flex gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                icon={<Wand2 className="h-3.5 w-3.5 text-[#3B82F6]" />}
                onClick={() => {
                  setQuickTryText(QUICK_TRY_SAMPLE);
                  handleQuickTrySubmit(QUICK_TRY_SAMPLE);
                }}
              >
                Dán thử mẫu
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={isParsing}
                icon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => handleQuickTrySubmit()}
              >
                Chốt đơn ngay
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1A0512]">
            Đơn hàng hôm nay
          </h2>
          <p className="text-xs text-[#6B7280]">
            Tên, SĐT và số phòng khách được ẩn an toàn · chủ quán kiểm tra lại món màu vàng trước khi chốt
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={
              <Landmark
                className={`h-3.5 w-3.5 ${
                  bankConfig.connected ? "text-[#10B981]" : "text-[#A50064]"
                }`}
              />
            }
            onClick={() => setBankModalOpen(true)}
          >
            {bankConfig.connected
              ? `Đã nối ${bankConfig.provider} (${bankConfig.bankCode})`
              : "Kết nối ngân hàng (3 chạm)"}
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={isParsing}
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setInputOpen(true)}
          >
            Thêm đơn
          </Button>
        </div>
      </div>

      <KitchenSummaryCard
        orders={batchOrders}
        onOpenBulkReminder={() => setBulkReminderOpen(true)}
      />

      {/* Clearly Separated Demo Sandbox Banner (Never Mixed with Real Actions) */}
      <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-amber-950">
            <FlaskConical className="h-3 w-3" />
            Chế độ Demo
          </span>
          <span className="text-amber-900 font-medium">
            Dùng thử khi chưa nối ngân hàng thật:
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {counts.pending > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="!bg-white !border-amber-300 !text-amber-950"
              loading={isStorming}
              icon={<Zap className="h-3.5 w-3.5 text-[#A50064]" />}
              onClick={handleRunWebhookStorm}
            >
              Giả lập tiền về ({Math.min(10, counts.pending)} đơn)
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="!bg-white !border-amber-300 !text-amber-950"
            loading={isStorming}
            onClick={handleSimulateUnmatched}
          >
            Giả lập CK sai nội dung
          </Button>
        </div>
      </div>

      {/* Unmatched Bank Transfers Queue */}
      <UnmatchedQueueCard
        transactions={unmatchedTransactions}
        unpaidOrders={unpaidQueue}
        onAssign={handleAssignUnmatched}
      />

      <OrderInputCard
        open={inputOpen}
        onClose={closeInput}
        isParsing={isParsing}
        onSubmit={runParse}
        onLoadDataset={handleLoadDataset}
      />

      {agentMeta && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#5CA9FB]/40 bg-blue-50/60 px-3.5 py-2 text-xs">
          <Bot className="h-4 w-4 text-[#3B82F6]" />
          <span className="text-[#4B5563]">Nhận diện loại hàng:</span>
          <b className="text-[#1A0512]">{agentMeta.profileName}</b>
          <span className="text-[#6B7280]">· đơn vị</span>
          {agentMeta.detectedUnits.map((u) => (
            <span
              key={u}
              className="rounded-md border border-blue-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#3B82F6]"
            >
              {u}
            </span>
          ))}
        </div>
      )}

      {toast && (
        <div className="rounded-xl bg-[#1A0512] px-4 py-2.5 text-xs font-semibold text-white shadow-md">
          ✓ {toast}
        </div>
      )}

      {/* Simplified Primary Filter Row + Collapsible Secondary Filters ("Bộ lọc khác") */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {primaryPills
              .filter((p) => p.id === "ALL" || p.count > 0)
              .map((p) => {
                const active = statusFilter === p.id;
                const toneCls =
                  p.tone === "red"
                    ? "border-red-400 text-[#DC2626] bg-red-50"
                    : p.tone === "rose"
                      ? "border-rose-300 text-[#E11D48] bg-rose-50"
                      : p.tone === "amber"
                        ? "border-amber-200 text-amber-800 bg-amber-50"
                        : "border-slate-200 text-[#6B7280] bg-white";
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStatusFilter(p.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                      active
                        ? p.tone === "red"
                          ? "border-[#EF4444] bg-[#EF4444] text-white"
                          : "border-[#A50064] bg-[#A50064] text-white"
                        : `${toneCls} hover:brightness-95`
                    }`}
                  >
                    {p.label} ({p.count})
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={() => setMoreFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-[#4B5563] hover:text-[#1A0512] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Bộ lọc khác
            <ChevronDown
              className={`h-3.5 w-3.5 transition ${
                moreFiltersOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {moreFiltersOpen && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1A0512]">
                <Layers className="h-3.5 w-3.5 text-[#A50064]" />
                Theo đợt đơn
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <BatchPill
                  active={activeBatchId === ALL_BATCHES}
                  icon={<Layers className="h-3.5 w-3.5" />}
                  label="Tất cả đơn"
                  count={orders.length}
                  onClick={() => onSelectBatch(ALL_BATCHES)}
                />
                {batches.map((b) => (
                  <BatchPill
                    key={b.id}
                    active={activeBatchId === b.id}
                    icon={BATCH_ICON[b.kind]}
                    label={b.label}
                    count={b.count}
                    onClick={() => onSelectBatch(b.id)}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap gap-1.5">
                {counts.risk > 0 && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter("RISK")}
                    className={`rounded-full border px-3 py-1 text-xs font-bold cursor-pointer ${
                      statusFilter === "RISK"
                        ? "border-[#EF4444] bg-[#EF4444] text-white"
                        : "border-rose-300 bg-rose-50 text-[#E11D48]"
                    }`}
                  >
                    Khách từng bom ({counts.risk})
                  </button>
                )}
                {counts.boomed > 0 && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter("BOOMED")}
                    className={`rounded-full border px-3 py-1 text-xs font-bold cursor-pointer ${
                      statusFilter === "BOOMED"
                        ? "border-slate-700 bg-slate-700 text-white"
                        : "border-slate-300 bg-slate-100 text-slate-700"
                    }`}
                  >
                    Đã bom hàng ({counts.boomed})
                  </button>
                )}
              </div>

              {zones.length > 1 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-[#6B7280]">
                  Điểm nhận
                  <select
                    value={zoneFilter}
                    onChange={(e) => setZoneFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#1A0512] outline-none cursor-pointer"
                  >
                    <option value="ALL">Tất cả ({zones.length})</option>
                    {zones.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}
      </div>

      {isParsing ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#5CA9FB]/40 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#3B82F6]">
            <span className="animate-twinkle text-sm">✦</span>
            Đang tách đơn và gom theo điểm nhận...
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-40 rounded-2xl animate-shimmer border border-slate-200/60"
              />
            ))}
          </div>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-[#6B7280]">
          Không có đơn nào khớp bộ lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              customerFlag={flagFor(order)}
              isSimulating={simulatingId === order.id}
              isCollectingCash={collectingId === order.id}
              isBusy={busyId === order.id}
              onSimulateBankTransfer={handleSimulateBankTransfer}
              onOpenReminder={setReminderOrder}
              onSendQR={setQrOrder}
              onCollectCash={handleCollectCash}
              onMarkBoom={handleMarkBoom}
              onMarkDelivered={handleMarkDelivered}
              onUpdateFlagNote={handleUpdateFlagNote}
              onUpdateItem={handleUpdateItem}
            />
          ))}
        </div>
      )}

      <ReminderModal
        order={reminderOrder}
        onClose={() => setReminderOrder(null)}
      />
      <BulkReminderModal
        open={bulkReminderOpen}
        orders={batchOrders}
        onClose={() => setBulkReminderOpen(false)}
        onOpenSingleReminder={(o) => setReminderOrder(o)}
      />
      <BankConnectModal
        open={bankModalOpen}
        config={bankConfig}
        onSave={(cfg) => {
          onBankConfigChange(cfg);
          showToast(
            `Đã kết nối ${cfg.provider} (${cfg.bankCode} ${cfg.accountNo}) — tiền về sẽ tự khớp`
          );
        }}
        onClose={() => setBankModalOpen(false)}
      />
      <SendQRModal order={qrOrder} onClose={() => setQrOrder(null)} />
    </div>
  );
}

function BatchPill({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`inline-flex max-w-[260px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
        active
          ? "border-[#A50064] bg-[#A50064]/8 text-[#A50064]"
          : "border-slate-200 bg-white text-[#4B5563] hover:border-slate-300 hover:text-[#1A0512]"
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
      <span
        className={`rounded-full px-1.5 text-[10px] font-bold ${
          active ? "bg-[#A50064] text-white" : "bg-slate-100 text-[#6B7280]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}
