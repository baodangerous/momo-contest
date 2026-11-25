import React from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { SellerProfile } from "@/types/khop";

interface TrustBadgeProps {
  seller: SellerProfile;
}

export function TrustBadge({ seller }: TrustBadgeProps) {
  const isTrusted = seller.trustLevel === "TRUSTED";

  return (
    <div
      className={`rounded-2xl border p-4 flex items-start gap-3 ${
        isTrusted
          ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
          : "bg-red-50/90 border-red-200 text-red-950"
      }`}
    >
      <div
        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          isTrusted
            ? "bg-[#10B981] text-white"
            : "bg-[#EF4444] text-white"
        }`}
      >
        {isTrusted ? (
          <ShieldCheck className="h-5 w-5" />
        ) : (
          <ShieldAlert className="h-5 w-5" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold truncate">{seller.shopName}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              isTrusted
                ? "bg-emerald-200/80 text-emerald-900"
                : "bg-red-200/80 text-red-900"
            }`}
          >
            {isTrusted ? "Hồ sơ uy tín" : "Cảnh báo rủi ro"}
          </span>
        </div>
        <p
          className={`mt-1 text-xs font-medium ${
            isTrusted ? "text-emerald-800" : "text-red-700"
          }`}
        >
          {seller.summaryText}
        </p>
      </div>
    </div>
  );
}

