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
import { formatVND, normalizeCustomerKey } from "@/lib/core-engine";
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

interface OrderRowBadge {
  label: string;
  bg: string;
  fg: string;
  action: string;
  hot: boolean;
}

function getOrderRowStyle(o: Order): OrderRowBadge {
  switch (o.status) {
    case "PENDING":
      return { label: "Chưa trả", bg: "#FFE4E6", fg: "#BE123C", action: "Gửi QR", hot: true };
    case "PARTIAL": {
      const diff = Math.max(0, o.totalAmount - o.paidAmount);
      const short = diff >= 1000 ? `${Math.round(diff / 1000)}k` : `${diff}đ`;
      return { label: `Thiếu ${short}`, bg: "#FEF3C7", fg: "#92400E", action: "Nhắc", hot: true };
    }
    case "OVERPAID": {
      const extra = Math.max(0, o.paidAmount - o.totalAmount);
      const short = extra >= 1000 ? `${Math.round(extra / 1000)}k` : `${extra}đ`;
      return { label: `Dư ${short}`, bg: "#DBEAFE", fg: "#1D4ED8", action: "Xem", hot: false };
    }
    case "ESCROW_HELD":
      return { label: "Giữ tiền", bg: "#EDE9FE", fg: "#6D28D9", action: "Xem", hot: false };
    case "DELIVERED":
      return { label: "Đã giao", bg: "#F1F5F9", fg: "#334155", action: "Xem", hot: false };
    case "BOOMED":
      return { label: "Đã bom", bg: "#E2E8F0", fg: "#334155", action: "Xem", hot: false };
    case "PAID":
    default:
      return { label: "Đã trả", bg: "#D1FAE5", fg: "#047857", action: "Giao", hot: false };
  }
}

function getInitial(name: string | undefined | null): string {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? "?";
  return last[0]?.toUpperCase() ?? "?";
}

/** 5 tông pastel dịu xen kẽ cho từng điểm giao (Hồng phấn · Tím oải hương · Xanh trời · Vàng kem · Xanh bạc hà) */
const ZONE_PASTEL_THEMES = [
  {
    bg: "linear-gradient(135deg, #FFF7FA 0%, #FCE7F1 100%)",
    border: "#F6D4E5",
    iconColor: "#C2185B",
    subColor: "#7A4A60",
  },
  {
    bg: "linear-gradient(135deg, #F8F5FF 0%, #ECE6FF 100%)",
    border: "#DCD2FB",
    iconColor: "#7C3AED",
    subColor: "#5B4A82",
  },
  {
    bg: "linear-gradient(135deg, #F4F9FF 0%, #E4F0FF 100%)",
    border: "#CDE2FC",
    iconColor: "#2563EB",
    subColor: "#425B84",
  },
  {
    bg: "linear-gradient(135deg, #FFFBF2 0%, #FEF0D4 100%)",
    border: "#F8DFB0",
    iconColor: "#D97706",
    subColor: "#7C5B2B",
  },
  {
    bg: "linear-gradient(135deg, #F3FBF7 0%, #E0F6EA 100%)",
    border: "#C3ECD6",
    iconColor: "#059669",
    subColor: "#3D6656",
  },
] as const;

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
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"GROUPED" | "CARDS">("GROUPED");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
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
        bankConfig.provider,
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
        bankConfig.provider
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

  // Gom đơn theo điểm giao đúng bố cục BOrders Canvas
  const deliveryGroups = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of visibleOrders) {
      const place = String(o.buildingOrTable ?? "").trim() || "Điểm giao khác";
      const list = map.get(place) ?? [];
      list.push(o);
      map.set(place, list);
    }
    return Array.from(map.entries()).map(([place, groupOrders]) => {
      const unpaidCnt = groupOrders.filter((o) => o.status === "PENDING").length;
      const checkCnt = groupOrders.filter(
        (o) => o.status === "PARTIAL" || o.status === "OVERPAID" || o.confidenceMin < 0.8
      ).length;
      const escrowCnt = groupOrders.filter((o) => o.status === "ESCROW_HELD").length;
      const groupTimes = groupOrders
        .map((o) => o.deliveryTime?.time)
        .filter((t): t is string => Boolean(t))
        .sort();
      let summary = "Đã trả hết";
      let summaryColor = "#047857";
      if (unpaidCnt > 0) {
        summary = `Còn ${unpaidCnt} đơn chưa trả`;
        summaryColor = "#BE123C";
      } else if (checkCnt > 0) {
        summary = "Cần kiểm tra";
        summaryColor = "#92400E";
      } else if (escrowCnt > 0) {
        summary = "Đang giữ tiền";
        summaryColor = "#6D28D9";
      }
      return {
        place,
        time: groupTimes[0],
        orders: groupOrders,
        summary,
        summaryColor,
      };
    });
  }, [visibleOrders]);

  const handleRowPrimaryAction = (o: Order) => {
    if (o.status === "PENDING") {
      setQrOrder(o);
    } else if (o.status === "PARTIAL") {
      setReminderOrder(o);
    } else if (o.status === "PAID") {
      void handleMarkDelivered(o);
    } else {
      setExpandedOrderId((cur) => (cur === o.id ? null : o.id));
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Thẻ tóm tắt hôm nay (hồng phớt sáng duy nhất) + danh sách cần nấu thu gọn */}
      {batchOrders.length > 0 && (
        <KitchenSummaryCard
          orders={batchOrders}
          onOpenBulkReminder={() => setBulkReminderOpen(true)}
        />
      )}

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

      {/* Trạng thái trống tinh gọn cho tài khoản mới */}
      {isLiveMode && orders.length === 0 && (
        <div className="rounded-3xl border border-pink-100/90 bg-white px-6 py-12 text-center shadow-[0_8px_30px_-14px_rgba(165,0,100,0.12)] space-y-4">
          <div className="relative mx-auto w-fit">
            <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-pink-50 shadow-[0_12px_28px_-12px_rgba(165,0,100,0.28)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/food-comtam.jpg"
                alt="Minh hoạ món ăn Tin Ting"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#A50064] text-white shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[#1F0A16]">
            Chưa có đơn hàng hôm nay
          </div>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-[#5B4352]">
            Dán bình luận khách hoặc liên kết Ví MoMo để bắt đầu gom đơn theo tòa và tự khớp tiền về.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Button
              size="md"
              variant="primary"
              className="!rounded-full"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setInputOpen(true)}
            >
              Thêm đơn ngay
            </Button>
            {!bankConfig.connected && (
              <Button
                size="md"
                variant="outline"
                className="!rounded-full"
                icon={<Landmark className="h-4 w-4 text-[#A50064]" />}
                onClick={() => setBankModalOpen(true)}
              >
                Nối Ví MoMo
              </Button>
            )}
            {onImportFromFacebook && (
              <Button size="md" variant="outline" className="!rounded-full" onClick={onImportFromFacebook}>
                {hasLiveFanpage ? "Chọn bài Fanpage" : "Nối Fanpage"}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Cụm mô phỏng Demo: tách màu tím nhạt riêng biệt hẳn khỏi phần vận hành thật */}
      {!isLiveMode && !bankConfig.connected && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF]/90 px-4 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-2.5 py-1 text-[11px] font-extrabold text-[#6D28D9]">
            <FlaskConical className="h-3.5 w-3.5" /> Mô phỏng Demo
          </span>
          {counts.pending > 0 && (
            <button
              type="button"
              disabled={isStorming}
              onClick={handleRunWebhookStorm}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-white px-3 py-1 font-bold text-[#4C1D95] transition hover:bg-[#EDE9FE] disabled:opacity-50 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-[#7C3AED]" />
              Giả lập tiền về
            </button>
          )}
          <button
            type="button"
            disabled={isStorming}
            onClick={handleSimulateUnmatched}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-white px-3 py-1 font-bold text-[#4C1D95] transition hover:bg-[#EDE9FE] disabled:opacity-50 cursor-pointer"
          >
            <ShuffleIcon className="h-3.5 w-3.5 text-[#7C3AED]" />
            CK sai nội dung
          </button>
          {onResetDemo && (
            <button
              type="button"
              disabled={isStorming}
              onClick={async () => {
                if (!window.confirm("Xóa các đơn đã thêm và quay về dữ liệu mẫu ban đầu?")) return;
                setIsStorming(true);
                try {
                  await onResetDemo();
                  setStatusFilter("ALL");
                  setZoneFilter("ALL");
                  showToast("Đã làm mới dữ liệu mẫu");
                } finally {
                  setIsStorming(false);
                }
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold text-[#6D28D9] transition hover:bg-[#EDE9FE] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Làm mới dữ liệu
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
        isLiveMode={isLiveMode}
        onSubmit={runParse}
        onLoadDataset={handleLoadDataset}
        extensionVersion={extensionVersion}
        onOpenGroupGuide={onOpenGroupGuide}
      />

      {toast && (
        <div
          role="status"
          className="animate-pill-slide-up fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-pink-100 bg-white px-4 py-2.5 text-xs font-bold text-[#1F0A16] shadow-[0_14px_32px_-10px_rgba(31,10,22,0.18)] md:bottom-6"
        >
          <span className="mr-1.5 text-[#059669]">✓</span>
          {toast}
        </div>
      )}

      {/* 2. Toàn bộ cụm "Đơn theo điểm giao" (tiêu đề + bộ lọc + các sảnh) gom trong 1 box lớn màu trắng */}
      {(!isLiveMode || orders.length > 0 || isParsing) && (
        <section
          id="order-list"
          className="overflow-hidden rounded-3xl border border-[#F1E4EB] bg-white shadow-[0_1px_2px_rgba(31,10,22,0.04),0_14px_36px_-22px_rgba(165,0,100,0.18)]"
        >
            {/* Tầng 1: Tiêu đề + Tìm kiếm + Hành động chính */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[18px] font-extrabold tracking-[-0.02em] text-[#1F0A16]">
                  Đơn theo điểm giao
                </h1>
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
                <label className="flex h-10 w-full min-w-[200px] items-center gap-2 rounded-full border border-[#EADBE3] bg-[#FBF7F9] px-3.5 text-[#5B4352] transition focus-within:border-[#A50064] focus-within:bg-white sm:w-[230px]">
                  <Search className="h-4 w-4 shrink-0" />
                  <input
                    id="tinting-order-search"
                    name="orderSearch"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm khách, mã đơn…"
                    aria-label="Tìm đơn"
                    className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#1F0A16] outline-none placeholder:text-[#8E7583]"
                  />
                </label>

                <Button
                  variant="outline"
                  size="sm"
                  className="!h-10 !px-4"
                  icon={
                    <span className="relative">
                      <Landmark className="h-4 w-4 text-[#A50064]" />
                      <span
                        className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white ${
                          bankConfig.connected ? "bg-[#059669]" : "bg-amber-400"
                        }`}
                      />
                    </span>
                  }
                  onClick={() => setBankModalOpen(true)}
                  title={
                    bankConfig.connected
                      ? bankConfig.provider === "MOMO"
                        ? `Đã nối Ví MoMo (${bankConfig.accountNo})`
                        : `Đã nối ${bankConfig.provider} (${bankConfig.bankCode})`
                      : "Liên kết Ví MoMo hoặc Ngân hàng"
                  }
                >
                  {bankConfig.connected
                    ? bankConfig.provider === "MOMO"
                      ? "Ví MoMo"
                      : bankConfig.provider
                    : "Nối MoMo"}
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  className="!h-10 !px-4.5"
                  loading={isParsing}
                  icon={<Plus className="h-4 w-4" />}
                  onClick={() => setInputOpen(true)}
                >
                  Thêm đơn
                </Button>
              </div>
            </div>

            {/* Tầng 2 (nền #FBF7F9 dịu): Toàn bộ Bộ lọc trạng thái + Lọc nâng cao + Đổi chế độ xem */}
            <div className="space-y-2.5 border-t border-[#F4E6EE] bg-[#FBF7F9]/85 px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Bộ lọc trạng thái */}
                <div
                  className="flex flex-wrap items-center gap-1 rounded-full bg-[#F2E6EC]/90 p-1"
                  role="group"
                  aria-label="Lọc trạng thái"
                >
                  {primaryPills
                    .filter((p) => p.id === "ALL" || p.count > 0)
                    .map((p) => {
                      const active = statusFilter === p.id;
                      const countColor =
                        p.id === "PENDING"
                          ? "#BE123C"
                          : p.id === "PARTIAL" || p.id === "LOW_CONF"
                            ? "#92400E"
                            : p.id === "PAID"
                              ? "#047857"
                              : "#5B4352";
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setStatusFilter(p.id)}
                          aria-pressed={active}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "bg-white text-[#A50064] shadow-[0_1px_3px_rgba(31,10,22,0.12)]"
                              : "text-[#5B4352] hover:text-[#1F0A16]"
                          }`}
                        >
                          <span>{p.id === "ALL" ? "Tất cả" : p.label}</span>
                          <span
                            className="font-bold"
                            style={{ color: active ? "#A50064" : countColor }}
                          >
                            {p.count}
                          </span>
                        </button>
                      );
                    })}
                </div>

                {/* Cụm lọc thêm & đổi kiểu xem gom gọn bên phải */}
                <div className="flex flex-wrap items-center gap-2">
                  {(dishes.length > 1 || zones.length > 1 || times.length > 0 || batches.length > 1) && (
                    <button
                      type="button"
                      onClick={() => setFiltersExpanded((v) => !v)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition cursor-pointer ${
                        filtersExpanded || hasExtraFilter
                          ? "border-pink-200 bg-[#FDF2F8] text-[#A50064]"
                          : "border-[#EADBE3] bg-white text-[#5B4352] hover:bg-[#FDF2F8] hover:text-[#A50064]"
                      }`}
                    >
                      Lọc thêm
                      {hasExtraFilter && <span className="h-1.5 w-1.5 rounded-full bg-[#A50064]" />}
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          filtersExpanded || hasExtraFilter ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}

                  <div className="inline-flex h-8 items-center rounded-full bg-[#F2E6EC]/90 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setViewMode("GROUPED")}
                      className={`h-7 rounded-full px-3 transition cursor-pointer ${
                        viewMode === "GROUPED"
                          ? "bg-white text-[#A50064] shadow-2xs"
                          : "text-[#5B4352]"
                      }`}
                    >
                      Theo điểm giao
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("CARDS")}
                      className={`h-7 rounded-full px-3 transition cursor-pointer ${
                        viewMode === "CARDS"
                          ? "bg-white text-[#A50064] shadow-2xs"
                          : "text-[#5B4352]"
                      }`}
                    >
                      Thẻ chi tiết
                    </button>
                  </div>
                </div>
              </div>

              {/* Bộ lọc mở rộng (Đợt đơn, Món, Điểm giao, Giờ giao) */}
              {(filtersExpanded || hasExtraFilter) && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#EFE1E9] pt-2.5">
                  {batches.length > 1 && (
                    <div className="flex items-center gap-1.5 pr-1">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#A50064]" aria-label="Đợt đơn" />
                      <BatchPill
                        active={activeBatchId === ALL_BATCHES}
                        icon={null}
                        label="Tất cả đợt"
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
                  )}
                  {dishes.length > 1 && (
                    <FilterSelect
                      value={dishFilter}
                      onChange={setDishFilter}
                      label="Lọc theo món"
                      icon={<Sparkles className="h-3.5 w-3.5" />}
                      options={[
                        { value: "ALL", label: "Mọi món" },
                        ...dishes.map((d) => ({ value: d, label: d })),
                      ]}
                    />
                  )}
                  {zones.length > 1 && (
                    <FilterSelect
                      value={zoneFilter}
                      onChange={setZoneFilter}
                      label="Lọc theo điểm giao"
                      icon={<MapPin className="h-3.5 w-3.5" />}
                      options={[
                        { value: "ALL", label: "Mọi điểm giao" },
                        ...zones.map((z) => ({ value: z, label: z })),
                      ]}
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
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        sortByTime
                          ? "bg-[#A50064] text-white"
                          : "border border-[#EADBE3] bg-white text-[#5B4352] hover:bg-[#FDF2F8]"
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
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-[#A50064] hover:bg-[#FDF2F8] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      Xóa lọc
                    </button>
                  )}
                </div>
              )}
            </div>

          {/* Phần thân chứa danh sách đơn bên trong cùng box lớn màu trắng */}
          <div className="border-t border-[#F4E6EE] bg-white p-4 sm:p-5">
          {isParsing ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-2xl border border-[#5CA9FB]/40 bg-blue-50 px-4 py-2.5 text-xs font-bold text-[#3B82F6]">
                <span className="animate-twinkle text-sm">✦</span>
                AI đang đọc bình luận, tạo đơn…
              </div>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {[1, 2].map((k) => (
                  <div
                    key={k}
                    className="h-56 rounded-3xl animate-shimmer border border-[#F1E4EB]"
                  />
                ))}
              </div>
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#EADBE3] bg-[#FBF7F9]/60 px-6 py-12 text-center">
              <span className="text-base font-bold text-[#1F0A16]">
                {batchOrders.length === 0
                  ? activeBatch
                    ? "Đợt này chưa có đơn"
                    : "Không có đơn nào ở mục này"
                  : "Không có đơn khớp bộ lọc"}
              </span>
              <span className="text-sm text-[#5B4352]">
                Chọn &ldquo;Tất cả&rdquo; để xem lại toàn bộ đơn hôm nay.
              </span>
              {(statusFilter !== "ALL" || hasExtraFilter) && (
                <Button size="sm" variant="outline" className="mt-2" onClick={clearFilters}>
                  Xem tất cả đơn
                </Button>
              )}
            </div>
          ) : viewMode === "GROUPED" ? (
            /* Danh sách dọc: Cột trái là điểm giao xen kẽ 5 màu pastel dịu, cột phải là danh sách người mua */
            <div className="space-y-3.5">
              {deliveryGroups.map((group, groupIdx) => {
                const theme = ZONE_PASTEL_THEMES[groupIdx % ZONE_PASTEL_THEMES.length];
                return (
                <section
                  key={group.place}
                  className="grid grid-cols-1 overflow-hidden rounded-3xl border bg-white shadow-[0_2px_12px_-6px_rgba(31,10,22,0.08)] md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)]"
                  style={{ borderColor: theme.border }}
                >
                  {/* Cột trái: Điểm giao / Sảnh căn giữa, phối màu pastel dịu + icon trong ô trắng */}
                  <div
                    className="flex flex-row items-center justify-between gap-3 border-b px-4 py-3.5 md:flex-col md:items-center md:justify-center md:gap-2.5 md:border-b-0 md:border-r md:p-5 md:text-center"
                    style={{ background: theme.bg, borderColor: theme.border }}
                  >
                    <div className="flex min-w-0 items-center gap-3 md:flex-col md:items-center md:gap-2">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_4px_12px_-4px_rgba(31,10,22,0.12)] ring-1 ring-black/5"
                        style={{ color: theme.iconColor }}
                      >
                        <MapPin className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-[16px] font-extrabold leading-snug tracking-tight text-[#1F0A16]">
                          {group.place}
                        </h2>
                        <span
                          className="mt-0.5 block text-xs font-medium"
                          style={{ color: theme.subColor }}
                        >
                          {group.time ? `Giao ${group.time} · ` : ""}
                          {group.orders.length} đơn
                        </span>
                      </div>
                    </div>

                    <span
                      className="shrink-0 rounded-full bg-white px-3 py-1 text-[11.5px] font-bold shadow-2xs ring-1 ring-black/5"
                      style={{ color: group.summaryColor }}
                    >
                      {group.summary}
                    </span>
                  </div>

                  {/* Cột phải: Danh sách người mua thuộc điểm giao đó */}
                  <ul className="space-y-1.5 bg-white p-2.5 sm:p-3">
                    {group.orders.map((order) => {
                      const st = getOrderRowStyle(order);
                      const isExpanded = expandedOrderId === order.id;
                      const isLowConf = order.confidenceMin < 0.8 && order.status !== "BOOMED";
                      const flagged = flagFor(order);
                      const itemsSummary = (order.items ?? [])
                        .map((i) => `${String(i.name ?? "").replace(" (?)", "")} ×${i.qty ?? 1}`)
                        .join(", ");

                      return (
                        <li
                          key={order.id}
                          className="overflow-hidden rounded-2xl bg-[#FBF7F9] transition hover:bg-[#F7EEF3]/80"
                        >
                          <div className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 sm:flex-nowrap sm:gap-3">
                            {/* Avatar chữ cái đầu + tên khách + món */}
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedOrderId((cur) => (cur === order.id ? null : order.id))
                              }
                              title="Bấm để xem & sửa chi tiết đơn"
                              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                            >
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                                style={{ background: st.bg, color: st.fg }}
                              >
                                {getInitial(order.customerAlias)}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-1.5 text-[14.5px] font-semibold text-[#1F0A16]">
                                  <span className="truncate">{order.customerAlias}</span>
                                  <span className="text-[13px] font-medium text-[#5B4352]">
                                    · {formatVND(order.totalAmount)}
                                  </span>
                                  {isLowConf && (
                                    <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.2 text-[10px] font-bold text-[#92400E]">
                                      Cần chọn
                                    </span>
                                  )}
                                  {flagged && (
                                    <span className="rounded-full bg-[#FFE4E6] px-1.5 py-0.2 text-[10px] font-bold text-[#BE123C]">
                                      Bom {flagged.boomCount}×
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-[13px] text-[#5B4352]">
                                  {itemsSummary}
                                </div>
                              </div>
                            </button>

                            {/* Trạng thái + nút hành động chính kích thước đều nhau */}
                            <div className="ml-auto flex shrink-0 items-center gap-2">
                              <span
                                className="inline-flex h-7 min-w-[78px] items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold"
                                style={{ background: st.bg, color: st.fg }}
                              >
                                {st.label}
                              </span>
                              <button
                                type="button"
                                disabled={busyId === order.id}
                                onClick={() => handleRowPrimaryAction(order)}
                                className={`inline-flex h-9 w-[88px] items-center justify-center whitespace-nowrap rounded-full text-[13px] font-bold transition cursor-pointer disabled:opacity-55 ${
                                  st.hot
                                    ? "bg-[#A50064] text-white hover:bg-[#8A0054]"
                                    : "border border-[#EADBE3] bg-white text-[#1F0A16] hover:border-pink-200 hover:bg-[#FDF2F8] hover:text-[#A50064]"
                                }`}
                              >
                                {st.action}
                              </button>
                            </div>
                          </div>

                          {/* Bấm vào dòng đơn để mở rộng thẻ chi tiết đầy đủ (sửa món, tiền mặt, bom hàng...) */}
                          {isExpanded && (
                            <div className="border-t border-[#EFE1E9] bg-white p-2.5">
                              <OrderCard
                                order={order}
                                customerFlag={flagged}
                                isLiveMode={isLiveMode}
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
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
                );
              })}
            </div>
          ) : (
            /* Chế độ xem toàn bộ thẻ chi tiết */
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {visibleOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  customerFlag={flagFor(order)}
                  isLiveMode={isLiveMode}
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
        </section>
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
            cfg.provider === "MOMO"
              ? `Đã liên kết Ví MoMo (${cfg.accountNo}) — tiền về sẽ tự khớp`
              : `Đã liên kết ${cfg.provider} (${cfg.bankCode} ${cfg.accountNo}) — tiền về sẽ tự khớp`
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
