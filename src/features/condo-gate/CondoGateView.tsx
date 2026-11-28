"use client";

import { toServerSnapshot } from "@/lib/order-snapshot";
import React, { useCallback, useMemo, useState } from "react";
import {
  Bot,
  Layers,
  MessageSquareText,
  Paperclip,
  Plus,
  Sparkles,
  Users,
  Wand2,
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
} from "@/types/khop";
import type { DatasetPreset } from "./input-sources";
import { KitchenSummaryCard } from "./KitchenSummaryCard";
import { OrderCard } from "./OrderCard";
import { OrderInputCard, type ParseRequest } from "./OrderInputCard";
import { ReminderModal } from "./ReminderModal";
import { SendQRModal } from "./SendQRModal";

export const ALL_BATCHES = "ALL";

interface CondoGateViewProps {
  orders: Order[];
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

type StatusFilter = "ALL" | "UNPAID" | "PAID" | "LOW_CONF" | "RISK" | "BOOMED";

const isUnpaid = (o: Order) => o.status === "PENDING" || o.status === "PARTIAL";
const isPaidStatus = (o: Order) =>
  o.status === "PAID" || o.status === "OVERPAID" || o.status === "DELIVERED";

export function CondoGateView({
  orders,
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
  const [qrOrder, setQrOrder] = useState<Order | null>(null);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [zoneFilter, setZoneFilter] = useState<string>("ALL");
  const [toast, setToast] = useState<string | null>(null);
  const [inputOpen, setInputOpen] = useState(false);
  const closeInput = useCallback(() => setInputOpen(false), []);

  const flagByKey = useMemo(
    () => new Map(customerFlags.map((f) => [f.customerKey, f])),
    [customerFlags]
  );
  const flagFor = (order: Order) =>
    flagByKey.get(normalizeCustomerKey(order.customerAlias));

  // Các đợt đơn, mới nhất trước (orders đã được xếp mới nhất trước)
  const batches = useMemo(() => {
    const map = new Map<string, OrderBatch & { count: number }>();
    for (const o of orders) {
      const id = o.batchId ?? "other";
      const cur = map.get(id);
      if (cur) cur.count += 1;
      else
        map.set(id, {
          id,
          label: o.batchLabel ?? "Đơn khác",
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
    if (zoneFilter !== "ALL") list = list.filter((o) => o.buildingOrTable === zoneFilter);
    switch (statusFilter) {
      case "UNPAID":
        return list.filter(isUnpaid);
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
    unpaid: batchOrders.filter(isUnpaid).length,
    paid: batchOrders.filter(isPaidStatus).length,
    lowConf: batchOrders.filter((o) => o.confidenceMin < 0.8 && o.status !== "BOOMED").length,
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
        // Server chỉ giữ bản đã che PII; trên máy người bán khôi phục comment gốc để đối chiếu
        let parsedOrders: Order[] = restoreOriginalComments(data.orders, tokenMap);
        if (isImg) {
          parsedOrders = await attachSourceImages(parsedOrders, fileObj.base64Data!);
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
              : data.aiFallback
                ? " · AI đang bận, đã dùng bộ bóc dự phòng"
                : " · bộ bóc dự phòng";
        showToast(`Đã bóc ${data.orders.length} đơn mới vào đợt “${batch.label}”${engineNote}`);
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

  const postJSON = async (url: string, body: unknown) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const sendWebhook = (order: Order, amount: number, sender: string, provider: string) =>
    fetch("/api/demo/simulate-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order: toServerSnapshot(order),
        provider,
        orderCode: order.orderCode,
        transferAmount: amount,
        content: `${sender} CK ${order.orderCode.replace("#", "")}`,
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
        const amount = isShort ? Math.max(5000, ord.totalAmount - 15000) : ord.totalAmount;
        const sender = isShort ? "TRAN VAN B" : "NGUYEN THI HOA";
        const data = await sendWebhook(ord, amount, sender, i % 2 === 0 ? "SEPAY" : "CASSO");
        if (data.ok && data.order) {
          onOrderUpdated(data.order);
          if (data.reconciliation?.matchStatus === "SHORTFALL") partial++;
          else exact++;
        }
      }
      showToast(`Giả lập tiền về: ${exact} đơn khớp đủ, ${partial} đơn chuyển thiếu`);
    } finally {
      setIsStorming(false);
    }
  };

  const handleSimulateBankTransfer = async (order: Order) => {
    setSimulatingId(order.id);
    try {
      const sender = order.customerAlias === "Mèo Ú" ? "NGUYEN THI HOA" : "NGUYEN VAN A";
      const data = await sendWebhook(order, order.totalAmount - order.paidAmount, sender, "SEPAY");
      if (data.ok && data.order) {
        onOrderUpdated(data.order);
        showToast(`Tiền về ${order.orderCode} từ ${sender} (${data.reconciliation.label})`);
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
        showToast(`Đã ghi nhận tiền mặt ${order.orderCode} (${order.customerAlias})`);
      } else {
        showToast(`Không ghi nhận được tiền mặt cho ${order.orderCode}`);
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
        showToast(`Đã lưu cảnh báo: ${order.customerAlias} bom ${data.flag.boomCount} đơn`);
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

  const handleUpdateItem = (orderId: string, itemId: string, patch: Partial<OrderItem>) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const nextItems = target.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it));
    onOrderUpdated({
      ...target,
      items: nextItems,
      confidenceMin: Math.min(...nextItems.map((i) => i.confidence)),
      totalAmount: nextItems.reduce((s, i) => s + i.qty * i.unitPrice, 0),
    });
  };

  const statusPills: Array<{ id: StatusFilter; label: string; count: number; tone?: "red" | "amber" | "slate" }> = [
    { id: "ALL", label: "Tất cả", count: counts.all },
    { id: "UNPAID", label: "Chưa trả / Thiếu", count: counts.unpaid, tone: "red" },
    { id: "PAID", label: "Đã trả", count: counts.paid },
    { id: "LOW_CONF", label: "Cần kiểm tra", count: counts.lowConf, tone: "amber" },
    { id: "RISK", label: "Khách từng bom", count: counts.risk, tone: "red" },
    { id: "BOOMED", label: "Bom hàng", count: counts.boomed, tone: "slate" },
  ];

  const activeBatch = batches.find((b) => b.id === activeBatchId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1A0512]">Đơn hàng</h2>
          <p className="text-xs text-[#6B7280]">
            Đơn từ bài viết Cộng đồng tự vào đây. Muốn tự thêm từ comment, ảnh chụp hoặc file thì bấm “Thêm đơn”.
          </p>
        </div>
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

      <KitchenSummaryCard
        orders={batchOrders}
        isStorming={isStorming}
        onRunWebhookStorm={handleRunWebhookStorm}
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
          <span className="text-[#4B5563]">AI nhận diện loại hàng:</span>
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

      {/* Đợt đơn: mỗi bài viết, mỗi lần dán, mỗi file là một đợt; bóc thêm không làm mất đợt cũ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1A0512]">
          <Layers className="h-4 w-4 text-[#A50064]" />
          Xem đơn theo đợt
          <span className="font-normal text-[#6B7280]">
            · mỗi bài viết, lần dán hoặc file là một đợt; bóc thêm không làm mất đợt cũ
          </span>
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

      {/* Bộ lọc trạng thái + điểm nhận */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {statusPills
            .filter((p) => p.id === "ALL" || p.count > 0)
            .map((p) => {
              const active = statusFilter === p.id;
              const toneCls =
                p.tone === "red"
                  ? "border-rose-300 text-[#E11D48] bg-rose-50"
                  : p.tone === "amber"
                    ? "border-amber-200 text-amber-800 bg-amber-50"
                    : p.tone === "slate"
                      ? "border-slate-300 text-slate-700 bg-slate-100"
                      : "border-slate-200 text-[#6B7280] bg-white";
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setStatusFilter(p.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                    active ? "border-[#A50064] bg-[#A50064] text-white" : `${toneCls} hover:brightness-95`
                  }`}
                >
                  {p.label} ({p.count})
                </button>
              );
            })}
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

      {isParsing ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#5CA9FB]/40 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#3B82F6]">
            <span className="animate-twinkle text-sm">✦</span>
            AI đang tách đơn và gom theo điểm nhận...
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-40 rounded-2xl animate-shimmer border border-slate-200/60" />
            ))}
          </div>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-[#6B7280]">
          {batchOrders.length === 0
            ? activeBatch
              ? `Đợt “${activeBatch.label}” chưa có đơn nào.`
              : "Chưa có đơn nào. Bấm “Thêm đơn” hoặc bóc comment từ một bài viết ở tab Cộng đồng."
            : "Không có đơn nào khớp bộ lọc."}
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

      <ReminderModal order={reminderOrder} onClose={() => setReminderOrder(null)} />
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
