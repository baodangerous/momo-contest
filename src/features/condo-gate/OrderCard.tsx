"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Banknote,
  BellRing,
  Check,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  PackageCheck,
  Pencil,
  Phone,
  QrCode,
  ShieldAlert,
  UserX,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDeliveryTime, formatVND } from "@/lib/core-engine";
import { extractEvidenceSpans } from "@/lib/comment-intelligence";
import { maskForDisplay, maskPIIBeforeAI } from "@/lib/privacy";
import { getFoodImageForOrder } from "@/features/delivery-map/map-locations";
import type { CustomerFlag, DeliveryTime, EvidenceSpan, Order, OrderItem } from "@/types/khop";

interface OrderCardProps {
  order: Order;
  customerFlag?: CustomerFlag;
  isLiveMode?: boolean;
  isSimulating?: boolean;
  isCollectingCash?: boolean;
  isBusy?: boolean;
  onSimulateBankTransfer: (order: Order) => void;
  onOpenReminder: (order: Order) => void;
  onSendQR: (order: Order) => void;
  onCollectCash: (order: Order) => Promise<void>;
  onMarkBoom: (order: Order, note: string) => Promise<void>;
  onMarkDelivered: (order: Order) => Promise<void>;
  onUpdateFlagNote: (customerKey: string, note: string) => Promise<void>;
  onUpdateItem: (
    orderId: string,
    itemId: string,
    patch: Partial<OrderItem>
  ) => void;
  onUpdateDeliveryTime: (orderId: string, value: DeliveryTime | undefined) => void;
}

type PendingConfirm = "NONE" | "CASH" | "BOOM";

export function OrderCard({
  order,
  customerFlag,
  isLiveMode = false,
  isSimulating,
  isCollectingCash,
  isBusy,
  onSimulateBankTransfer,
  onOpenReminder,
  onSendQR,
  onCollectCash,
  onMarkBoom,
  onMarkDelivered,
  onUpdateFlagNote,
  onUpdateItem,
  onUpdateDeliveryTime,
}: OrderCardProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [pending, setPending] = useState<PendingConfirm>("NONE");
  const [boomNote, setBoomNote] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const isBoomed = order.status === "BOOMED";
  const isDelivered = order.status === "DELIVERED";
  const isPaid =
    order.status === "PAID" || order.status === "OVERPAID" || isDelivered;
  const isShortfall = order.status === "PARTIAL";
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);

  const startEdit = (item: OrderItem) => {
    setEditingItemId(item.id);
    setDraftName(item.name.replace(" (?)", ""));
  };

  const commitEdit = (item: OrderItem) => {
    onUpdateItem(order.id, item.id, {
      name: draftName.trim() || item.name,
      confidence: 1,
      note:
        item.note === "AI chưa rõ có trứng" || item.note === "AI chưa chắc món"
          ? "Đã xác nhận"
          : item.note,
    });
    setEditingItemId(null);
  };

  const handleConfirmCash = async () => {
    await onCollectCash(order);
    setPending("NONE");
  };

  const handleConfirmBoom = async () => {
    await onMarkBoom(order, boomNote);
    setPending("NONE");
    setBoomNote("");
  };

  return (
    <div
      className={`flex flex-col rounded-2xl border-[1.5px] border-[#E2CFD9] p-4 shadow-[0_2px_6px_-2px_rgba(26,5,18,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D9A3C2] hover:shadow-[0_10px_24px_-12px_rgba(165,0,100,0.18)] ${
        isBoomed ? "bg-slate-50" : isShortfall ? "bg-red-50/70 animate-pulse-danger" : "bg-white"
      }`}
    >
      {customerFlag && !isBoomed && (
        <BoomWarning flag={customerFlag} onUpdateNote={onUpdateFlagNote} />
      )}

      {/* 1. Ai · trạng thái · bao nhiêu tiền */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getFoodImageForOrder(order)}
            alt=""
            className="h-11 w-11 shrink-0 rounded-xl object-cover border border-slate-200/80 shadow-2xs"
          />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-extrabold text-[#1A0512]">
              {order.customerAlias}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B7280]">
              <span className="font-mono font-bold text-[#A50064]">{order.orderCode}</span>
              <span>·</span>
              <span className="truncate">{order.buildingOrTable}</span>
            </div>
            {!isBoomed && !isDelivered && (
              <DeliveryTimeChip
                value={order.deliveryTime}
                onChange={(v) => onUpdateDeliveryTime(order.id, v)}
              />
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <StatusBadge
            status={order.status}
            shortfallText={isShortfall ? `Thiếu ${formatVND(remaining)}` : undefined}
          />
          <div
            className={`mt-1 text-base font-black ${
              isBoomed ? "text-slate-400 line-through" : "text-[#1A0512]"
            }`}
          >
            {formatVND(order.totalAmount)}
          </div>
        </div>
      </div>

      {/* 2. Món */}
      <div className="mt-2.5 space-y-1.5">
        {order.items.map((item) => {
          const isLowConf = item.confidence < 0.8;
          const isEditing = editingItemId === item.id;
          const quickOptions = isLowConf ? getQuickResolveOptions(item) : [];
          return (
            <div
              key={item.id}
              className={`rounded-lg px-2 py-1.5 text-xs ${
                isLowConf
                  ? "bg-amber-100/85 border border-amber-300 text-amber-950"
                  : "text-[#1A0512]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-1.5">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && commitEdit(item)}
                      className="w-full rounded-lg border border-amber-400 bg-white px-2 py-1 text-xs font-semibold outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => commitEdit(item)}
                      className="rounded-lg bg-[#10B981] p-1 text-white cursor-pointer"
                      aria-label="Lưu tên món"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer group"
                    title="Bấm để sửa tên món"
                  >
                    <span className="shrink-0 font-bold text-[#A50064]">
                      {item.unit ? `${item.qty} ${item.unit}` : `${item.qty}x`}
                    </span>
                    <span className="truncate font-semibold">{item.name}</span>
                    {item.note && (
                      <span className="truncate text-[11px] text-[#6B7280]">· {item.note}</span>
                    )}
                    {!isLowConf && (
                      <Pencil className="ml-auto h-3 w-3 shrink-0 text-slate-300 opacity-0 transition group-hover:opacity-100" />
                    )}
                  </button>
                )}
                <span className="shrink-0 font-semibold text-[#4B5563]">
                  {formatVND(item.qty * item.unitPrice)}
                </span>
              </div>

              {isLowConf && !isEditing && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1 pt-1 border-t border-amber-200/80">
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-900 mr-0.5">
                    <AlertTriangle className="h-3 w-3" />
                    Chọn nhanh:
                  </span>
                  {quickOptions.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() =>
                        onUpdateItem(order.id, item.id, {
                          name: opt.name,
                          unitPrice: item.unitPrice + opt.priceDelta,
                          note: opt.label,
                          confidence: 1,
                        })
                      }
                      className="rounded-md bg-white border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-950 hover:bg-amber-200/70 transition cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 underline cursor-pointer"
                  >
                    Sửa tay
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. Tình trạng thanh toán */}
      {isShortfall && (
        <div className="mt-2 rounded-lg bg-[#EF4444] px-2.5 py-1 text-[11px] font-bold text-white">
          Đã trả {formatVND(order.paidAmount)} · còn thiếu {formatVND(remaining)}
        </div>
      )}
      {isBoomed ? (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
          <UserX className="h-3.5 w-3.5 shrink-0" />
          Khách bom hàng{order.boomedAt && ` lúc ${formatTime(order.boomedAt)}`} · đã lưu cảnh báo
        </div>
      ) : isPaid && order.paymentMethod === "CASH" ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          <Banknote className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="min-w-0 truncate">
            <b className="font-semibold">Đã thu tiền mặt</b>
            {order.cashCollectedAt && (
              <span className="text-amber-800/70"> · lúc {formatTime(order.cashCollectedAt)}</span>
            )}
          </span>
        </div>
      ) : (
        isPaid && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-900">
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={3} />
            <span className="min-w-0 truncate">
              <b className="font-semibold">Đã nhận đủ tiền</b>
              {order.lastSenderName && (
                <span className="text-emerald-800/70"> · từ {order.lastSenderName}</span>
              )}
            </span>
          </div>
        )
      )}

      {/* 4. Chi tiết giao hàng & comment gốc (thu gọn) */}
      <button
        type="button"
        onClick={() => setDetailsOpen((v) => !v)}
        className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#4B5563] hover:bg-slate-100 cursor-pointer"
        aria-expanded={detailsOpen}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A50064]" />
          <span className="truncate">
            {isDelivered
              ? "Đã giao · phòng & SĐT đã tự hủy"
              : [
                  "Giao hàng",
                  order.delivery?.room ? "có phòng" : null,
                  order.delivery?.phone ? "có SĐT" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </span>
          <span className="text-slate-300">|</span>
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#A50064]" />
          Comment gốc
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition ${detailsOpen ? "rotate-180" : ""}`}
        />
      </button>
      {detailsOpen && (
        <div>
          <DeliverySection
            order={order}
            revealed={revealed}
            onToggleReveal={() => setRevealed((v) => !v)}
          />
          <SourceCommentEvidence order={order} revealed={revealed} />
        </div>
      )}

      {/* 5. Hành động: mỗi trạng thái một hàng nút chính */}
      <div className="mt-auto pt-3">
        {!isPaid && !isBoomed && pending === "NONE" && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              icon={<QrCode className="h-3.5 w-3.5" />}
              onClick={() => onSendQR(order)}
            >
              Gửi QR
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 !border-emerald-300 !text-emerald-800 hover:!bg-emerald-50"
              icon={<Banknote className="h-3.5 w-3.5" />}
              onClick={() => setPending("CASH")}
            >
              Nhận tiền mặt
            </Button>
            <div className="relative" ref={menuRef}>
              <Button
                variant="outline"
                size="sm"
                className="px-2"
                title="Thao tác khác"
                aria-label="Thao tác khác"
                loading={isSimulating}
                icon={<MoreHorizontal className="h-4 w-4" />}
                onClick={() => setMenuOpen((v) => !v)}
              />
              {menuOpen && (
                <div className="absolute bottom-full right-0 z-30 mb-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-lg">
                  <MenuAction
                    icon={<BellRing className="h-3.5 w-3.5 text-amber-600" />}
                    label="Nhắc nợ khéo"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenReminder(order);
                    }}
                  />
                  {!isLiveMode && (
                    <MenuAction
                      icon={<Zap className="h-3.5 w-3.5 text-[#A50064]" />}
                      label="Giả lập tiền về (demo)"
                      onClick={() => {
                        setMenuOpen(false);
                        onSimulateBankTransfer(order);
                      }}
                    />
                  )}
                  <MenuAction
                    icon={<UserX className="h-3.5 w-3.5 text-slate-600" />}
                    label="Khách bom hàng"
                    onClick={() => {
                      setMenuOpen(false);
                      setPending("BOOM");
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {!isPaid && !isBoomed && pending === "CASH" && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
            <span className="text-[11px] font-bold text-emerald-900">
              Đã nhận đủ {formatVND(remaining)} tiền mặt?
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="ghost" size="sm" className="px-2" onClick={() => setPending("NONE")}>
                Hủy
              </Button>
              <Button
                variant="success"
                size="sm"
                className="px-2.5"
                loading={isCollectingCash}
                icon={<Check className="h-3.5 w-3.5" />}
                onClick={handleConfirmCash}
              >
                Xác nhận
              </Button>
            </div>
          </div>
        )}

        {!isPaid && !isBoomed && pending === "BOOM" && (
          <div className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2">
            <div className="text-[11px] font-bold text-slate-800">
              Đánh dấu {order.customerAlias} bom hàng?
            </div>
            <input
              value={boomNote}
              onChange={(e) => setBoomNote(e.target.value)}
              placeholder="Lưu ý cho lần sau (VD: không nghe máy)"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none focus:border-slate-500"
            />
            <div className="mt-1.5 flex justify-end gap-1">
              <Button variant="ghost" size="sm" className="px-2" onClick={() => setPending("NONE")}>
                Hủy
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="px-2.5 !border-slate-500 !text-slate-800"
                loading={isBusy}
                icon={<UserX className="h-3.5 w-3.5" />}
                onClick={handleConfirmBoom}
              >
                Xác nhận bom
              </Button>
            </div>
          </div>
        )}

        {isPaid && !isDelivered && (
          <Button
            variant="outline"
            size="sm"
            className="w-full !border-emerald-300 !text-emerald-800 hover:!bg-emerald-50"
            loading={isBusy}
            icon={<PackageCheck className="h-3.5 w-3.5" />}
            onClick={() => onMarkDelivered(order)}
          >
            Đã giao xong
          </Button>
        )}
      </div>
    </div>
  );
}

function MenuAction({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-semibold text-[#1A0512] hover:bg-slate-100 cursor-pointer"
    >
      {icon}
      {label}
    </button>
  );
}

function getQuickResolveOptions(
  item: OrderItem
): Array<{ label: string; name: string; priceDelta: number }> {
  const text = `${item.name} ${item.note ?? ""}`.toLowerCase();
  if (text.includes("trứng") || text.includes("đặc biệt")) {
    return [
      { label: "Có trứng (+10k)", name: item.name.replace(" (?)", ""), priceDelta: 10000 },
      { label: "Không trứng", name: item.name.replace(" (?)", ""), priceDelta: 0 },
    ];
  }
  if (text.includes("size") || text.includes("ly") || item.unit === "ly") {
    return [
      { label: "Size M", name: item.name.replace(" (?)", ""), priceDelta: 0 },
      { label: "Size L (+5k)", name: item.name.replace(" (?)", ""), priceDelta: 5000 },
    ];
  }
  return [
    { label: "Đúng món này", name: item.name.replace(" (?)", ""), priceDelta: 0 },
  ];
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
}

/** Bỏ tiền tố "Tên:" nếu comment gốc bắt đầu bằng tên khách. */
function stripAliasPrefix(comment: string, alias: string): string {
  const trimmed = comment.trim();
  const prefix = `${alias}:`;
  return trimmed.toLowerCase().startsWith(prefix.toLowerCase())
    ? trimmed.slice(prefix.length).trim()
    : trimmed;
}

function BoomWarning({
  flag,
  onUpdateNote,
}: {
  flag: CustomerFlag;
  onUpdateNote: (customerKey: string, note: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(flag.note ?? "");

  const save = async () => {
    await onUpdateNote(flag.customerKey, draft);
    setEditing(false);
  };

  return (
    <div className="mb-2 rounded-xl border border-[#EF4444]/40 bg-red-50 px-2.5 py-2 text-[11px] text-red-950">
      <div className="flex items-start gap-1.5">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
        <div className="min-w-0 flex-1">
          <div className="font-extrabold text-[#B91C1C]">
            Khách từng bom {flag.boomCount} đơn · gần nhất {formatDate(flag.lastBoomAt)}
          </div>
          {editing ? (
            <div className="mt-1 flex items-center gap-1">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
                placeholder="Lưu ý cho lần mua sau"
                className="w-full rounded-md border border-red-300 bg-white px-1.5 py-0.5 text-[11px] outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={save}
                className="rounded-md bg-[#EF4444] p-0.5 text-white cursor-pointer"
                aria-label="Lưu lưu ý"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraft(flag.note ?? "");
                setEditing(true);
              }}
              className="mt-0.5 flex w-full items-start gap-1 text-left cursor-pointer group"
              title="Sửa lưu ý"
            >
              <span className="break-words">
                {flag.note ? `Lưu ý: ${flag.note}` : "Chưa có lưu ý — bấm để thêm"}
              </span>
              <Pencil className="mt-0.5 h-3 w-3 shrink-0 text-red-400 opacity-60 group-hover:opacity-100" />
            </button>
          )}
          <div className="mt-0.5 font-semibold text-[#B91C1C]">
            → Nên yêu cầu chuyển khoản trước (Gửi QR) rồi mới làm món.
          </div>
        </div>
      </div>
    </div>
  );
}

function DeliverySection({
  order,
  revealed,
  onToggleReveal,
}: {
  order: Order;
  revealed: boolean;
  onToggleReveal: () => void;
}) {
  const isDelivered = order.status === "DELIVERED";
  const contact = order.delivery;

  if (isDelivered) {
    return (
      <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900">
        <PackageCheck className="h-3.5 w-3.5 shrink-0" />
        Đã giao tới {order.buildingOrTable} · phòng & SĐT đã tự hủy
      </div>
    );
  }

  return (
    <div className="mt-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-[#1A0512]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-bold text-[#6B7280] uppercase tracking-wide text-[10px]">
          <MapPin className="h-3 w-3" />
          Giao hàng
        </span>
        {(contact?.phone || contact?.room) && (
          <button
            type="button"
            onClick={onToggleReveal}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3B82F6] hover:underline cursor-pointer"
          >
            {revealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {revealed ? "Ẩn" : "Hiện"} phòng & SĐT
          </button>
        )}
      </div>
      <div className="mt-1 space-y-0.5">
        <div>
          <span className="text-[#6B7280]">Điểm nhận: </span>
          <b>{order.buildingOrTable}</b>
        </div>
        {contact?.room && (
          <div>
            <span className="text-[#6B7280]">Phòng/tầng: </span>
            <b>{revealed ? contact.room : maskForDisplay(contact.room, "room")}</b>
          </div>
        )}
        {contact?.phone && (
          <div className="flex items-center gap-1">
            <span className="text-[#6B7280]">SĐT: </span>
            {revealed ? (
              <a
                href={`tel:${contact.phone.replace(/\D/g, "")}`}
                className="inline-flex items-center gap-1 font-bold text-[#A50064] hover:underline"
              >
                <Phone className="h-3 w-3" />
                {contact.phone}
              </a>
            ) : (
              <b>{maskForDisplay(contact.phone, "phone")}</b>
            )}
          </div>
        )}
        {!contact?.phone && !contact?.room && (
          <div className="text-[#6B7280]">
            Comment không ghi phòng/SĐT — giao tại điểm nhận.
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Comment hiển thị trên thẻ: token PII của server hiện là "[đã ẩn]";
 * khi chưa bấm "Hiện", phòng/SĐT trong comment gốc cũng được che bớt.
 */
function displayComment(text: string, revealed: boolean): string {
  const cleaned = text.replace(/\[(?:PHONE|UNIT)_MASKED_\d+\]/g, "[đã ẩn]");
  if (revealed) return cleaned;
  const { maskedText, tokenMap } = maskPIIBeforeAI(cleaned);
  let out = maskedText;
  for (const [token, original] of Object.entries(tokenMap)) {
    const type = token.startsWith("[PHONE_MASKED_") ? "phone" : "room";
    out = out.split(token).join(maskForDisplay(original, type));
  }
  return out;
}

function renderHighlightedComment(text: string, spans: EvidenceSpan[]): React.ReactNode {
  if (!text || spans.length === 0) return text;
  type Range = { start: number; end: number; kind: EvidenceSpan["kind"] };
  const lower = text.toLowerCase();
  const ranges: Range[] = [];

  for (const sp of spans) {
    const target = sp.text.trim().toLowerCase();
    if (target.length < 2) continue;
    const idx = lower.indexOf(target);
    if (idx === -1) continue;
    const end = idx + sp.text.trim().length;
    const overlaps = ranges.some((r) => idx < r.end && end > r.start);
    if (!overlaps) ranges.push({ start: idx, end, kind: sp.kind });
  }

  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a.start - b.start);

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i];
    if (r.start > cursor) {
      nodes.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, r.start)}</React.Fragment>);
    }
    const cls =
      r.kind === "DISH"
        ? "rounded bg-pink-100/90 px-1 font-bold text-[#A50064]"
        : r.kind === "LOCATION"
          ? "rounded bg-sky-100 px-1 font-bold text-sky-900"
          : "rounded bg-amber-100 px-1 font-semibold text-amber-900";
    nodes.push(
      <mark key={`m-${i}`} className={cls}>
        {text.slice(r.start, r.end)}
      </mark>
    );
    cursor = r.end;
  }
  if (cursor < text.length) {
    nodes.push(<React.Fragment key="t-end">{text.slice(cursor)}</React.Fragment>);
  }
  return nodes;
}

function SourceCommentEvidence({
  order,
  revealed,
}: {
  order: Order;
  revealed: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  if (!order.sourceImage && !order.rawComment) return null;

  // Ảnh đã được cắt đúng vùng comment (AI trả về sourceBox) thì hiện ảnh;
  // nếu chưa cắt được, hiện comment dạng chữ kèm Explainable AI Highlighting.
  const showCroppedImage =
    Boolean(order.sourceImage) && (Boolean(order.sourceBox) || !order.rawComment);
  const cleanText = displayComment(
    stripAliasPrefix(order.rawComment ?? "", order.customerAlias),
    revealed
  );
  const spans =
    order.evidenceSpans && order.evidenceSpans.length > 0
      ? order.evidenceSpans
      : extractEvidenceSpans(order);
  const confPct = Math.round((order.confidenceMin ?? 0.9) * 100);
  const confTier =
    order.confidenceMin >= 0.85 ? "GREEN" : order.confidenceMin >= 0.55 ? "YELLOW" : "GRAY";

  return (
    <div className="mt-2.5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-[#6B7280]">
        <span className="inline-flex items-center gap-1">
          <MessageCircle className="h-3 w-3" />
          Comment gốc để đối chiếu
          <span
            className={`ml-1 rounded-full px-1.5 py-0.2 normal-case tracking-normal text-[9.5px] font-extrabold ${
              confTier === "GREEN"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-100 text-amber-900"
            }`}
          >
            AI {confPct}%
          </span>
        </span>
        {order.sourceImage && !showCroppedImage && (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="inline-flex items-center gap-1 normal-case tracking-normal text-[#3B82F6] hover:underline cursor-pointer"
          >
            <ImageIcon className="h-3 w-3" />
            Xem ảnh chụp gốc
          </button>
        )}
      </div>

      {showCroppedImage ? (
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 cursor-zoom-in"
          title="Bấm để xem ảnh gốc"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={order.sourceImage}
            alt={`Comment gốc của ${order.customerAlias}`}
            className="max-h-28 w-full object-cover object-top"
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full gap-2 rounded-xl bg-[#F0F2F5] px-2.5 py-2 text-left cursor-pointer"
          title={expanded ? "Thu gọn" : "Xem đầy đủ"}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A50064]/15 text-[11px] font-bold text-[#A50064]">
            {order.customerAlias.trim().charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold text-[#1A0512]">
              {order.customerAlias}
            </span>
            <span
              className={`block text-xs leading-snug text-[#1A0512] break-words ${
                expanded ? "" : "line-clamp-3"
              }`}
            >
              {renderHighlightedComment(cleanText, spans)}
            </span>
            {order.ambiguityReasons && order.ambiguityReasons.length > 0 && (
              <span className="mt-1 block text-[10.5px] font-semibold text-amber-800">
                Lưu ý: {order.ambiguityReasons[0]}
              </span>
            )}
          </span>
        </button>
      )}

      {zoomed &&
        order.sourceImage &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
            onClick={() => setZoomed(false)}
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute right-4 top-4 rounded-full bg-white/90 p-1.5 text-slate-700 hover:bg-white cursor-pointer"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={order.sourceImage}
              alt={`Ảnh chụp gốc của ${order.customerAlias}`}
              className="max-h-[88vh] max-w-full rounded-xl shadow-xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </div>
  );
}

/** Giờ giao: hiện giờ đọc được từ comment, bấm để người bán đặt/sửa/xóa */
function DeliveryTimeChip({
  value,
  onChange,
}: {
  value?: DeliveryTime;
  onChange: (v: DeliveryTime | undefined) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value?.time ?? "");

  if (editing) {
    const save = () => {
      onChange(draft ? { time: draft, source: "SELLER" } : undefined);
      setEditing(false);
    };
    return (
      <div className="mt-1 flex items-center gap-1">
        <Clock className="h-3.5 w-3.5 text-[#A50064]" />
        <input
          type="time"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setEditing(false);
          }}
          aria-label="Giờ giao"
          className="rounded-md border border-slate-300 px-1.5 py-0.5 text-xs font-semibold text-[#1A0512] outline-none focus:border-[#A50064]"
        />
        <button
          type="button"
          onClick={save}
          aria-label="Lưu giờ giao"
          className="rounded-md bg-[#A50064] p-1 text-white cursor-pointer"
        >
          <Check className="h-3 w-3" />
        </button>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setEditing(false);
            }}
            aria-label="Xóa giờ giao"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value?.time ?? "");
        setEditing(true);
      }}
      title={value?.source === "COMMENT" ? "Đọc từ comment của khách · bấm để sửa" : "Bấm để đặt giờ giao"}
      className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold cursor-pointer transition ${
        value
          ? "bg-sky-50 text-sky-800 hover:bg-sky-100"
          : "text-[#9CA3AF] hover:bg-slate-100 hover:text-[#4B5563]"
      }`}
    >
      <Clock className="h-3 w-3" />
      {value ? formatDeliveryTime(value) : "Giờ giao"}
      {value?.source === "COMMENT" && (
        <MessageCircle className="h-3 w-3 opacity-60" aria-label="từ comment" />
      )}
    </button>
  );
}
