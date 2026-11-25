"use client";

import React from "react";
import { Database, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type DatasetPreset = "comtam_10" | "ktx_30" | "comtam_50" | "stress_100";

interface DatasetToolbarProps {
  loadingPreset: DatasetPreset | null;
  isStorming: boolean;
  unpaidCount: number;
  onLoadPreset: (preset: DatasetPreset) => void;
  onRunWebhookStorm: () => void;
}

const PRESETS: Array<{ id: DatasetPreset; label: string }> = [
  { id: "comtam_10", label: "10 Cơm tấm" },
  { id: "ktx_30", label: "30 KTX ĐHQG" },
  { id: "comtam_50", label: "50 Cao điểm" },
  { id: "stress_100", label: "100 Stress-Test" },
];

export function DatasetToolbar({
  loadingPreset,
  isStorming,
  unpaidCount,
  onLoadPreset,
  onRunWebhookStorm,
}: DatasetToolbarProps) {
  return (
    <div className="rounded-xl border border-blue-200/70 bg-[#EAF5FB]/60 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1E3A8A]">
          <Database className="h-3.5 w-3.5 text-[#3F8FED]" />
          Kho dữ liệu test thực tế (560 bản ghi)
        </span>
        {unpaidCount > 0 && (
          <Button
            variant="success"
            size="sm"
            loading={isStorming}
            icon={<Zap className="h-3 w-3" />}
            onClick={onRunWebhookStorm}
          >
            Bão Webhook ({Math.min(10, unpaidCount)} đơn)
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={loadingPreset !== null}
            onClick={() => onLoadPreset(p.id)}
            className="rounded-lg border border-blue-200 bg-white px-2 py-1.5 text-[11px] font-bold text-[#111827] hover:border-[#3F8FED] hover:text-[#3F8FED] transition cursor-pointer disabled:opacity-50"
          >
            {loadingPreset === p.id ? "Đang nạp..." : p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

