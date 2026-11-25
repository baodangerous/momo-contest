"use client";

import React, { useState } from "react";
import { CheckCircle2, Lock, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatVND } from "@/lib/core-engine";

interface EscrowProtectionCardProps {
  amount: number;
}

export function EscrowProtectionCard({ amount }: EscrowProtectionCardProps) {
  const [escrowOn, setEscrowOn] = useState(true);
  const [stage, setStage] = useState<"READY" | "HELD" | "RELEASED" | "REFUNDED">(
    "READY"
  );

  return (
    <Card className="border-red-200 bg-gradient-to-br from-red-50/50 to-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3F8FED] text-white">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-sm font-bold text-[#111827]">
                Giữ tiền an toàn (Mini-Escrow)
              </h4>
              <span className="rounded-full bg-[#EAF5FB] px-2 py-0.5 text-[10px] font-bold text-[#3F8FED]">
                Mô phỏng
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Tiền cọc được giữ tạm tại MoMo, chỉ giải ngân khi bạn nhận đủ hàng.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEscrowOn((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
            escrowOn ? "bg-[#10B981]" : "bg-slate-300"
          }`}
          aria-label="Bật giữ tiền an toàn"
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
              escrowOn ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {!escrowOn ? (
        <div className="mt-3 rounded-xl bg-red-100/80 border border-red-200 p-2.5 text-xs font-semibold text-red-800 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Cảnh báo: Chuyển thẳng cho tài khoản mới có nguy cơ bị bùng cọc!
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {stage === "READY" && (
            <Button
              variant="ai"
              size="md"
              className="w-full"
              icon={<Lock className="h-4 w-4" />}
              onClick={() => setStage("HELD")}
            >
              Chuyển {formatVND(amount)} vào Quỹ Giữ Tiền An Toàn
            </Button>
          )}

          {stage === "HELD" && (
            <div className="space-y-2">
              <div className="rounded-xl bg-[#EAF5FB] border border-blue-200 p-3 text-xs font-semibold text-[#1E3A8A]">
                🔒 MoMo đang giữ an toàn {formatVND(amount)}. Người bán chưa thể
                rút tiền cho tới khi bạn xác nhận nhận sầu riêng.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="success"
                  size="sm"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => setStage("RELEASED")}
                >
                  Đã nhận hàng
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => setStage("REFUNDED")}
                >
                  Không giao → Hoàn tiền
                </Button>
              </div>
            </div>
          )}

          {stage === "RELEASED" && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800 flex items-center justify-between">
              <span>✓ Đã giải ngân {formatVND(amount)} cho người bán!</span>
              <button
                type="button"
                onClick={() => setStage("READY")}
                className="underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          {stage === "REFUNDED" && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-bold text-amber-900 flex items-center justify-between">
              <span>🛡️ Đã hoàn 100% ({formatVND(amount)}) về ví bạn!</span>
              <button
                type="button"
                onClick={() => setStage("READY")}
                className="underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

