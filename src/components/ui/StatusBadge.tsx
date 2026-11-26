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
    className: "bg-rose-50 text-[#E11D48] border-rose-300",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  PAID: {
    label: "Đã trả",
    className: "bg-emerald-50 text-[#10B981] border-emerald-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  PARTIAL: {
    label: "Thiếu tiền!",
    className: "bg-[#EF4444] text-white border-[#DC2626] shadow-xs",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
  OVERPAID: {
    label: "Chuyển dư",
    className: "bg-amber-50 text-[#F59E0B] border-amber-200",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  ESCROW_HELD: {
    label: "Đang giữ tiền an toàn",
    className: "bg-[#EAF5FB] text-[#3F8FED] border-blue-200",
    icon: <Lock className="h-3.5 w-3.5" />,
  },
  DELIVERED: {
    label: "Đã giao",
    className: "bg-emerald-100 text-emerald-800 border-emerald-300",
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

