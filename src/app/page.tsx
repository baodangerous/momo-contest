"use client";

import React, { useEffect, useState } from "react";
import { Building2, Radio, ShieldCheck, Store } from "lucide-react";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { Order } from "@/types/khop";
import { BuyerView } from "@/features/buyer-view/BuyerView";
import { CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CounterGateView } from "@/features/counter-gate/CounterGateView";

type TabId = "CONDO" | "BUYER" | "COUNTER";

const TABS: Array<{ id: TabId; label: string; shortLabel: string; icon: React.ReactNode }> = [
  {
    id: "CONDO",
    label: "1. Chung cư / KTX",
    shortLabel: "Chung cư",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    id: "BUYER",
    label: "2. Người mua & Chống lừa đảo",
    shortLabel: "Người mua",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    id: "COUNTER",
    label: "3. Quầy quán Voice AI",
    shortLabel: "Quầy quán",
    icon: <Store className="h-4 w-4" />,
  },
];

export default function KhopAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>("CONDO");
  const [condoOrders, setCondoOrders] = useState<Order[]>(
    INITIAL_DEMO_CONDO_ORDERS
  );
  const [selectedBuyerOrder, setSelectedBuyerOrder] = useState<Order>(
    INITIAL_DEMO_CONDO_ORDERS[0]
  );
  const [realtimeLive, setRealtimeLive] = useState(false);

  // Sync initial orders from backend API & subscribe to Supabase Realtime if configured
  useEffect(() => {
    fetch("/api/orders?gate=CONDO")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.orders) && data.orders.length > 0) {
          setCondoOrders(data.orders);
          setSelectedBuyerOrder(data.orders[0]);
        }
      })
      .catch(() => {});

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel("khop-orders-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          setCondoOrders((prev) =>
            prev.map((o) =>
              o.orderCode === row.order_code
                ? {
                    ...o,
                    status: row.status as Order["status"],
                    paidAmount: Number(row.paid_amount ?? o.paidAmount),
                  }
                : o
            )
          );
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleOrdersParsed = (newOrders: Order[]) => {
    setCondoOrders(newOrders);
    if (newOrders[0]) {
      setSelectedBuyerOrder(newOrders[0]);
    }
  };

  const handleOrderUpdated = (updated: Order) => {
    setCondoOrders((prev) =>
      prev.map((o) =>
        o.id === updated.id || o.orderCode === updated.orderCode ? updated : o
      )
    );
    if (selectedBuyerOrder.orderCode === updated.orderCode) {
      setSelectedBuyerOrder(updated);
    }
  };

  const handleOpenBuyerLink = (order: Order) => {
    setSelectedBuyerOrder(order);
    setActiveTab("BUYER");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      {/* Brand Header (MoMo Pink) */}
      <header className="sticky top-0 z-30 bg-[#A50064] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-base font-black text-[#A50064] shadow-xs">
              K
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold tracking-tight">
                  Khớp
                </h1>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                  MoMo Khớp AI
                </span>
              </div>
              <p className="text-[11px] text-pink-100">
                1 Lõi AI – 2 Cổng vào • Tiền về tự khớp
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
            <Radio
              className={`h-3.5 w-3.5 ${
                realtimeLive ? "text-emerald-300 animate-pulse" : "text-pink-200"
              }`}
            />
            <span className="hidden sm:inline">
              {realtimeLive ? "Supabase Realtime" : "Webhook Ready"}
            </span>
          </div>
        </div>

        {/* 3-Tab Navigation Bar */}
        <div className="bg-white border-b border-slate-200">
          <div className="mx-auto grid max-w-6xl grid-cols-3 gap-1.5 px-3 py-2">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#A50064] text-white shadow-xs"
                      : "bg-slate-50 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
                  }`}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-5">
        {activeTab === "CONDO" && (
          <CondoGateView
            orders={condoOrders}
            onOrdersParsed={handleOrdersParsed}
            onOrderUpdated={handleOrderUpdated}
            onOpenBuyerLink={handleOpenBuyerLink}
          />
        )}

        {activeTab === "BUYER" && (
          <BuyerView selectedOrder={selectedBuyerOrder} />
        )}

        {activeTab === "COUNTER" && <CounterGateView />}
      </main>
    </div>
  );
}

