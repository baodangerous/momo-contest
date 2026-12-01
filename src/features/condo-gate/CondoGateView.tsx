"use client";

import { toServerSnapshot } from "@/lib/order-snapshot";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bot,
  RotateCcw,
  Shuffle as ShuffleIcon,
  ChevronDown,
  Clock,
  FlaskConical,
  Landmark,
  Layers,
  MapPin,
  MessageSquareText,
  Paperclip,
  Plus,
  Search,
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
  DeliveryTime,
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
  onResetDemo?: () => Promise<void>;
  isLiveMode?: boolean;
  hasLiveFanpage?: boolean;
  onImportFromFacebook?: () => void;
  liveAutoSync?: boolean;
  onToggleLiveAutoSync?: () => void;
  onSyncLiveNow?: () => Promise<void>;
  watchedPostCount?: number;
  liveSyncing?: boolean;
  lastSyncedAt?: string | null;
  extensionVersion?: string | null;
  onOpenGroupGuide?: () => void;
  openPasteSignal?: number;
}


const BATCH_ICON: Record<OrderBatchKind, React.ReactNode> = {
  DEMO: <Sparkles className="h-3.5 w-3.5" />,
  POST: <Users className="h-3.5 w-3.5" />,
  PASTE: <MessageSquareText className="h-3.5 w-3.5" />,
  FILE: <Paperclip className="h-3.5 w-3.5" />,
  SAMPLE: <Wand2 className="h-3.5 w-3.5" />,
};

/** Bỏ dấu + chữ thường để gõ "suon bi" vẫn ra "Sườn bì" */
const fold = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

const NO_TIME = "__none";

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
  onResetDemo,
  isLiveMode = false,
  hasLiveFanpage = false,
  onImportFromFacebook,
  liveAutoSync = false,
  onToggleLiveAutoSync,
  onSyncLiveNow,
  watchedPostCount = 0,
  liveSyncing = false,
  lastSyncedAt = null,
  extensionVersion = null,
  onOpenGroupGuide,
  openPasteSignal = 0,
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
  const [listOpen, setListOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [dishFilter, setDishFilter] = useState("ALL");
  const [timeFilter, setTimeFilter] = useState("ALL");
  const [sortByTime, setSortByTime] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [inputOpen, setInputOpen] = useState(false);

  useEffect(() => {
    if (openPasteSignal > 0) setInputOpen(true);
  }, [openPasteSignal]);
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

  const dishes = useMemo(
    () =>
      Array.from(new Set(batchOrders.flatMap((o) => o.items.map((i) => i.name)))).sort((a, b) =>
        a.localeCompare(b, "vi")
      ),
    [batchOrders]
  );

  const times = useMemo(
    () =>
      Array.from(
        new Set(batchOrders.flatMap((o) => (o.deliveryTime ? [o.deliveryTime.time] : [])))
      ).sort(),
    [batchOrders]
  );

  const isRisky = (o: Order) =>
    o.status !== "BOOMED" && flagByKey.has(normalizeCustomerKey(o.customerAlias));

  const visibleOrders = useMemo(() => {
    let list = batchOrders;
    if (zoneFilter !== "ALL")
      list = list.filter((o) => o.buildingOrTable === zoneFilter);
    if (dishFilter !== "ALL")
      list = list.filter((o) => o.items.some((i) => i.name === dishFilter));
    if (timeFilter !== "ALL")
      list = list.filter((o) =>
        timeFilter === NO_TIME ? !o.deliveryTime : o.deliveryTime?.time === timeFilter
      );
    const q = fold(query.trim());
    if (q)
      list = list.filter((o) =>
        fold(
          [
            o.customerAlias,
            o.orderCode,
            o.buildingOrTable,
            o.batchLabel ?? "",
            o.deliveryTime?.time ?? "",
            ...o.items.map((i) => `${i.name} ${i.note ?? ""}`),
          ].join(" ")
        ).includes(q)
      );
    switch (statusFilter) {
      case "PENDING":
        list = list.filter((o) => o.status === "PENDING");
        break;
      case "PARTIAL":
        list = list.filter((o) => o.status === "PARTIAL");
        break;
      case "PAID":
        list = list.filter(isPaidStatus);
        break;
      case "LOW_CONF":
        list = list.filter((o) => o.confidenceMin < 0.8 && o.status !== "BOOMED");
        break;
      case "RISK":
        list = list.filter(isRisky);
        break;
      case "BOOMED":
        list = list.filter((o) => o.status === "BOOMED");
        break;
    }
    if (sortByTime)
      list = [...list].sort((a, b) =>
        (a.deliveryTime?.time ?? "99").localeCompare(b.deliveryTime?.time ?? "99")
      );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchOrders, statusFilter, zoneFilter, dishFilter, timeFilter, query, sortByTime, flagByKey]);

  const hasExtraFilter =
    query.trim() !== "" || dishFilter !== "ALL" || timeFilter !== "ALL" || zoneFilter !== "ALL";
  const clearFilters = () => {
    setQuery("");
    setDishFilter("ALL");
    setTimeFilter("ALL");
    setZoneFilter("ALL");
    setStatusFilter("ALL");
  };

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
          mode: isLiveMode ? "live" : "demo",
          merchantProfile: req.profile,
          maskedText,
          postContent: req.postContent,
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
        const engineNote =
          data.engine === "groq"
            ? " · AI Groq"
            : data.engine === "gemini"
              ? " · AI Gemini"
              : data.fastPath
                ? " · bộ đọc nhanh (danh sách dài)"
                : data.aiFallback
                ? " · AI đang bận, đã dùng bộ đọc dự phòng"
                : " · bộ đọc dự phòng";
        const ctxNote =
          data.postContext?.menu?.length > 0
            ? ` · hiểu ${data.postContext.menu.length} món từ bài đăng`
            : "";
        showToast(
          `Đã lên ${data.orders.length} đơn mới vào đợt “${batch.label}”${ctxNote}${engineNote}`
        );
      }
    } finally {
      setIsParsing(false);
    }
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

  const postJSON = async (url: string, body: Record<string, unknown>) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: isLiveMode ? "live" : "demo", ...body }),
    });
    return res.json();
  };

  const sendWebhook = (
    order: Order | null,
    amount: number,
    sender: string,
    provider: string,
    customContent?: string
  ) =>
    fetch("/api/demo/simulate-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order: order ? toServerSnapshot(order) : undefined,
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
        order: toServerSnapshot(order),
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
        order: toServerSnapshot(order),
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
      flags: customerFlags,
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
    const updated: Order = {
      ...target,
      items: nextItems,
      confidenceMin: Math.min(...nextItems.map((i) => i.confidence)),
      totalAmount: Math.round(nextItems.reduce((s, i) => s + i.qty * i.unitPrice, 0)),
      updatedAt: new Date().toISOString(),
    };
    onOrderUpdated(updated);
    void postJSON("/api/orders", { order: toServerSnapshot(updated) }).catch(() => {});
  };

  const handleUpdateDeliveryTime = (orderId: string, value: DeliveryTime | undefined) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    onOrderUpdated({ ...target, deliveryTime: value });
  };

  const primaryPills: Array<{
    id: StatusFilter;
    label: string;
    count: number;
    tone?: "red" | "amber" | "rose" | "slate";
  }> = [
    { id: "ALL", label: "Hôm nay", count: counts.all },
    { id: "PENDING", label: "Chưa trả", count: counts.pending, tone: "rose" },
    { id: "PARTIAL", label: "Thiếu tiền", count: counts.partial, tone: "red" },
    { id: "PAID", label: "Đã trả", count: counts.paid },
    { id: "LOW_CONF", label: "Cần chọn giúp", count: counts.lowConf, tone: "amber" },
    { id: "RISK", label: "Khách từng bom", count: counts.risk, tone: "red" },
    { id: "BOOMED", label: "Đã bom", count: counts.boomed, tone: "slate" },
  ];

  const activeBatch = batches.find((b) => b.id === activeBatchId);

  const unpaidQueue = batchOrders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  );

  return (
    <div className="space-y-4">
      {/* Tiêu đề + thao tác chính */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight text-[#1A0512]">Đơn hàng</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-[#4B5563]">
            {batchOrders.length}
          </span>
          {agentMeta && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#3B82F6]"
              title={`AI nhận diện: ${agentMeta.profileName} · đơn vị ${agentMeta.detectedUnits.join(", ")}`}
            >
              <Bot className="h-3.5 w-3.5" />
              {agentMeta.profileName}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenGroupGuide && (
            <Button
              variant="outline"
              size="md"
              icon={
                <span className="relative">
                  <Users className="h-4 w-4 text-[#7E22CE]" />
                  {extensionVersion && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-white" />
                  )}
                </span>
              }
              onClick={onOpenGroupGuide}
              title={
                extensionVersion
                  ? `Tin Ting Extension v${extensionVersion} đã kết nối — sẵn sàng đồng bộ Group Facebook`
                  : "Đồng bộ bài đăng trên Group Facebook theo thời gian thực"
              }
            >
              {extensionVersion ? "Group LIVE" : "Group Facebook"}
            </Button>
          )}
          <Button
            variant="outline"
            size="md"
            icon={
              <span className="relative">
                <Landmark className="h-4 w-4 text-[#A50064]" />
                <span
                  className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white ${
                    bankConfig.connected ? "bg-[#10B981]" : "bg-amber-400"
                  }`}
                />
              </span>
            }
            onClick={() => setBankModalOpen(true)}
            title={bankConfig.connected ? `Đã nối ${bankConfig.provider} (${bankConfig.bankCode})` : "Chưa nối ngân hàng"}
          >
            {bankConfig.connected ? bankConfig.provider : "Nối ngân hàng"}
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

      {/* Thanh theo dõi bình luận Facebook Fanpage real-time (chỉ hiện khi có kết nối Fanpage LIVE) */}
      {hasLiveFanpage && watchedPostCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-emerald-950">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                liveAutoSync ? "bg-[#10B981] animate-pulse" : "bg-slate-400"
              }`}
            />
            <span className="font-extrabold">
              {liveAutoSync
                ? `Đang theo dõi bình luận real-time (${watchedPostCount} bài Fanpage · tự kéo mỗi 20s)`
                : `Đã tạm dừng tự động kéo bình luận (${watchedPostCount} bài Fanpage)`}
            </span>
            {lastSyncedAt && (
              <span className="text-[11px] text-emerald-800/80">
                · Cập nhật lúc {lastSyncedAt}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onSyncLiveNow && (
              <button
                type="button"
                disabled={liveSyncing}
                onClick={() => onSyncLiveNow()}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-emerald-900 shadow-2xs hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className={`h-3 w-3 ${liveSyncing ? "animate-spin" : ""}`} />
                {liveSyncing ? "Đang kéo…" : "Kéo ngay"}
              </button>
            )}
            {onToggleLiveAutoSync && (
              <button
                type="button"
                onClick={onToggleLiveAutoSync}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-transparent px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
              >
                {liveAutoSync ? "Tạm dừng" : "Bật real-time"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Trạng thái trống rõ ràng cho tài khoản thật (không trộn dữ liệu mẫu) */}
      {isLiveMode && orders.length === 0 && (
        <div className="rounded-2xl border border-dashed border-pink-200 bg-white px-5 py-7 text-center space-y-3">
          <div className="text-sm font-extrabold text-[#1A0512]">
            Quán của bạn đã sẵn sàng nhận đơn!
          </div>
          <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#6B7280]">
            Dữ liệu hoàn toàn riêng tư và tách biệt khỏi bản Demo. Bạn có thể dán ngay bài bán hàng
            + bình luận từ Group Facebook/Zalo, dùng Extension đồng bộ Group real-time, hoặc nối
            thêm Fanpage Facebook.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button
              size="md"
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setInputOpen(true)}
            >
              Dán bài Group / bình luận ngay
            </Button>
            {onOpenGroupGuide && (
              <Button
                size="md"
                variant="outline"
                icon={<Users className="h-4 w-4 text-[#7E22CE]" />}
                onClick={onOpenGroupGuide}
              >
                Đồng bộ Group Real-Time
              </Button>
            )}
            {onImportFromFacebook && (
              <Button size="md" variant="outline" onClick={onImportFromFacebook}>
                {hasLiveFanpage ? "Chọn bài từ Fanpage" : "Kết nối thêm Fanpage"}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Thử nghiệm khi chưa nối ngân hàng thật (chỉ hiện ở Chế độ Demo) */}
      {!isLiveMode && !bankConfig.connected && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
            <FlaskConical className="h-3 w-3" /> Demo
          </span>
          {counts.pending > 0 && (
            <button
              type="button"
              disabled={isStorming}
              onClick={handleRunWebhookStorm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-amber-950 shadow-2xs hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-[#A50064]" />
              Giả lập tiền về
            </button>
          )}
          <button
            type="button"
            disabled={isStorming}
            onClick={handleSimulateUnmatched}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-amber-950 shadow-2xs hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
          >
            <ShuffleIcon className="h-3.5 w-3.5 text-amber-700" />
            CK sai nội dung
          </button>
          {onResetDemo && (
            <button
              type="button"
              disabled={isStorming}
              onClick={async () => {
                if (!window.confirm("Xóa các đơn đã thêm và quay về dữ liệu demo ban đầu?")) return;
                setIsStorming(true);
                try {
                  await onResetDemo();
                  setStatusFilter("ALL");
                  setZoneFilter("ALL");
                  showToast("Đã làm mới dữ liệu demo");
                } finally {
                  setIsStorming(false);
                }
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Làm mới demo
            </button>
          )}
        </div>
      )}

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
        extensionVersion={extensionVersion}
        onOpenGroupGuide={onOpenGroupGuide}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1A0512] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          ✓ {toast}
        </div>
      )}

      {/* Danh sách đơn: thu gọn / mở rộng */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          aria-expanded={listOpen}
          aria-controls="order-list"
          className="inline-flex items-center gap-2 rounded-lg px-1 py-1 text-base font-extrabold text-[#1A0512] hover:text-[#A50064] cursor-pointer"
        >
          <ChevronDown className={`h-5 w-5 transition-transform ${listOpen ? "" : "-rotate-90"}`} />
          Danh sách đơn
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#4B5563]">
            {visibleOrders.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          className="rounded-lg px-2.5 py-1 text-xs font-bold text-[#A50064] hover:bg-pink-50 cursor-pointer"
        >
          {listOpen ? "Thu gọn" : "Mở danh sách"}
        </button>
      </div>

      {listOpen && (
      <div id="order-list" className="space-y-4">
      {/* Đợt đơn + bộ lọc */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
          <Layers className="h-4 w-4 shrink-0 text-[#A50064]" aria-label="Đợt đơn" />
          <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
            <BatchPill
              active={activeBatchId === ALL_BATCHES}
              icon={null}
              label="Tất cả"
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc trạng thái">
            {primaryPills
              .filter((p) => p.id === "ALL" || p.count > 0)
              .map((p) => {
                const active = statusFilter === p.id;
                const dot =
                  p.tone === "red"
                    ? "bg-[#EF4444]"
                    : p.tone === "rose"
                      ? "bg-rose-400"
                      : p.tone === "amber"
                      ? "bg-amber-400"
                      : p.tone === "slate"
                        ? "bg-slate-500"
                        : p.id === "PAID"
                          ? "bg-[#10B981]"
                          : "";
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStatusFilter(p.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-[#1A0512] text-white"
                        : "text-[#4B5563] hover:bg-slate-100"
                    }`}
                  >
                    {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
                    {p.label}
                    <span className={active ? "text-white/70" : "text-[#9CA3AF]"}>{p.count}</span>
                  </button>
                );
              })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-3 py-2.5">
          <label className="relative flex min-w-[180px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên khách, mã đơn, món…"
              aria-label="Tìm đơn"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-sm text-[#1A0512] outline-none placeholder:text-[#9CA3AF] focus:border-[#A50064] focus:bg-white"
            />
          </label>
          {dishes.length > 1 && (
            <FilterSelect
              value={dishFilter}
              onChange={setDishFilter}
              label="Lọc theo món"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              options={[{ value: "ALL", label: "Mọi món" }, ...dishes.map((d) => ({ value: d, label: d }))]}
            />
          )}
          {zones.length > 1 && (
            <FilterSelect
              value={zoneFilter}
              onChange={setZoneFilter}
              label="Lọc theo điểm giao"
              icon={<MapPin className="h-3.5 w-3.5" />}
              options={[{ value: "ALL", label: "Mọi điểm giao" }, ...zones.map((z) => ({ value: z, label: z }))]}
            />
          )}
          {times.length > 0 && (
            <FilterSelect
              value={timeFilter}
              onChange={setTimeFilter}
              label="Lọc theo giờ giao"
              icon={<Clock className="h-3.5 w-3.5" />}
              options={[
                { value: "ALL", label: "Mọi giờ giao" },
                ...times.map((t) => ({ value: t, label: t })),
                { value: NO_TIME, label: "Chưa có giờ" },
              ]}
            />
          )}
          {times.length > 0 && (
            <button
              type="button"
              onClick={() => setSortByTime((v) => !v)}
              aria-pressed={sortByTime}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                sortByTime ? "bg-[#1A0512] text-white" : "border border-slate-200 text-[#4B5563] hover:bg-slate-100"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Giao sớm trước
            </button>
          )}
          {hasExtraFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[#A50064] hover:bg-pink-50 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {isParsing ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#5CA9FB]/40 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#3B82F6]">
            <span className="animate-twinkle text-sm">✦</span>
            AI đang đọc comment, tạo đơn…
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
          {batchOrders.length === 0
            ? activeBatch
              ? "Đợt này chưa có đơn"
              : "Chưa có đơn"
            : "Không có đơn khớp bộ lọc"}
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
              onUpdateDeliveryTime={handleUpdateDeliveryTime}
            />
          ))}
        </div>
      )}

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
      <SendQRModal
        order={qrOrder}
        bankConfig={bankConfig}
        onClose={() => setQrOrder(null)}
      />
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
  icon: React.ReactNode | null;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-pressed={active}
      className={`inline-flex max-w-[240px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
        active
          ? "bg-[#A50064] text-white shadow-xs"
          : "bg-slate-50 text-[#4B5563] hover:bg-pink-50 hover:text-[#A50064]"
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
      <span
        className={`rounded-full px-1.5 text-[10px] font-bold ${
          active ? "bg-white/25 text-white" : "bg-white text-[#6B7280]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function FilterSelect({
  value,
  onChange,
  label,
  icon,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  icon: React.ReactNode;
  options: Array<{ value: string; label: string }>;
}) {
  const active = value !== "ALL";
  return (
    <label className="relative inline-flex items-center">
      <span
        className={`pointer-events-none absolute left-2 ${active ? "text-[#A50064]" : "text-[#9CA3AF]"}`}
      >
        {icon}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={`max-w-[180px] truncate rounded-lg border py-1.5 pl-7 pr-2 text-xs font-semibold outline-none cursor-pointer ${
          active
            ? "border-[#A50064]/40 bg-pink-50 text-[#A50064]"
            : "border-slate-200 bg-white text-[#1A0512]"
        }`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
