import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  UserX,
  XCircle,
} from "lucide-react";
import type { OrderStatus } from "@/types/khop";

interface StatusBadgeProps {
  status: OrderStatus;
  shortfallText?: string;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  PENDING: {
    label: "Chưa trả",
    className: "bg-[#FFE4E6] text-[#BE123C] border-rose-200/80",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  PAID: {
    label: "Đã trả",
    className: "bg-[#D1FAE5] text-[#047857] border-emerald-200/80",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  PARTIAL: {
    label: "Thiếu tiền!",
    className: "bg-[#FEF3C7] text-[#92400E] border-amber-300/80",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
  OVERPAID: {
    label: "Chuyển dư",
    className: "bg-[#DBEAFE] text-[#1D4ED8] border-blue-200/80",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  ESCROW_HELD: {
    label: "Đang giữ tiền an toàn",
    className: "bg-[#EDE9FE] text-[#6D28D9] border-violet-200/80",
    icon: <Lock className="h-3.5 w-3.5" />,
  },
  DELIVERED: {
    label: "Đã giao",
    className: "bg-[#F1F5F9] text-[#334155] border-slate-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  BOOMED: {
    label: "Bom hàng",
    className: "bg-slate-700 text-white border-slate-700",
    icon: <UserX className="h-3.5 w-3.5" />,
  },
};

export function StatusBadge({ status, shortfallText }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.className}`}
    >
      {cfg.icon}
      <span>{shortfallText || cfg.label}</span>
    </span>
  );
}

export function AIBadge({ label = "Tin Ting AI" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#3B82F6] border border-[#5CA9FB]/50">
      <Sparkles className="h-3 w-3" />
      {label}
    </span>
  );
}

export function PrivacyShieldBadge({ count }: { count?: number }) {
  return (
    <span
      title="SĐT, số phòng, tầng/lầu và hẻm được ẩn danh tại trình duyệt trước khi gửi lên AI"
      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#10B981] border border-emerald-200"
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      <span>
        Đã ẩn danh dữ liệu{count && count > 0 ? ` (${count})` : ""}
      </span>
    </span>
  );
}

