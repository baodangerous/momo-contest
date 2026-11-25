"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QRCard } from "@/components/ui/QRCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TrustBadge } from "@/components/ui/TrustBadge";
import { formatVND } from "@/lib/core-engine";
import {
  RISKY_ESCROW_ORDER,
  RISKY_SELLER,
  TRUSTED_SELLER,
} from "@/lib/demo-data";
import type { Order } from "@/types/khop";
import { EphemeralDeliveryPass } from "./EphemeralDeliveryPass";
import { EscrowProtectionCard } from "./EscrowProtectionCard";

interface BuyerViewProps {
  selectedOrder: Order;
}

export function BuyerView({ selectedOrder }: BuyerViewProps) {
  const [scenario, setScenario] = useState<"TRUSTED" | "RISKY">("TRUSTED");

  const activeOrder =
    scenario === "TRUSTED" ? selectedOrder : RISKY_ESCROW_ORDER;
  const activeSeller =
    scenario === "TRUSTED" ? TRUSTED_SELLER : RISKY_SELLER;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* 1-Click Scenario Switcher */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button
          variant={scenario === "TRUSTED" ? "success" : "outline"}
          size="md"
          icon={<ShieldCheck className="h-4 w-4" />}
          onClick={() => setScenario("TRUSTED")}
        >
          Link Người bán uy tín (1-Click Demo)
        </Button>
        <Button
          variant={scenario === "RISKY" ? "danger" : "outline"}
          size="md"
          icon={<ShieldAlert className="h-4 w-4" />}
          onClick={() => setScenario("RISKY")}
        >
          Link Gom sầu riêng cọc 100% — Người bán mới
        </Button>
      </div>

      {/* Mobile-First Mini-App Frame */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
        <div className="space-y-4 md:col-span-7">
          <TrustBadge seller={activeSeller} />

          <Card>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#A50064]/10 px-2 py-0.5 font-mono text-xs font-extrabold text-[#A50064]">
                    {activeOrder.orderCode}
                  </span>
                  <span className="text-xs font-semibold text-[#6B7280]">
                    {activeOrder.buildingOrTable}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-extrabold text-[#111827]">
                  Đơn hàng của {activeOrder.customerAlias}
                </h3>
              </div>
              <StatusBadge status={activeOrder.status} />
            </div>

            <div className="mt-3 space-y-2">
              {activeOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="text-[#111827]">
                    <span className="font-bold text-[#A50064]">
                      {item.qty}x
                    </span>{" "}
                    <span className="font-semibold">{item.name}</span>
                    {item.note && (
                      <span className="ml-1.5 text-xs text-[#6B7280]">
                        ({item.note})
                      </span>
                    )}
                  </div>
                  <span className="font-bold">
                    {formatVND(item.qty * item.unitPrice)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs font-semibold text-[#6B7280]">
                Tổng thanh toán
              </span>
              <span className="text-lg font-extrabold text-[#A50064]">
                {formatVND(activeOrder.totalAmount)}
              </span>
            </div>
          </Card>

          {scenario === "TRUSTED" ? (
            <EphemeralDeliveryPass
              orderId={activeOrder.id}
              orderCode={activeOrder.orderCode}
            />
          ) : (
            <EscrowProtectionCard amount={activeOrder.totalAmount} />
          )}
        </div>

        <div className="md:col-span-5">
          <QRCard
            bankCode={activeSeller.bankCode}
            accountNo={activeSeller.accountNo}
            accountName={activeSeller.accountName}
            amount={activeOrder.totalAmount}
            orderCode={activeOrder.orderCode}
          />
        </div>
      </div>
    </div>
  );
}

