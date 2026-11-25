"use client";

import React, { useEffect, useState } from "react";
import { Building2, Radio, ShieldCheck, Sparkles, Store } from "lucide-react";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { Order } from "@/types/khop";
import { BuyerView } from "@/features/buyer-view/BuyerView";
import { CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CounterGateView } from "@/features/counter-gate/CounterGateView";

type TabId = "CONDO" | "BUYER" | "COUNTER";

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  {
    id: "CONDO",
    label: "1. Chung cư / KTX",
    shortLabel: "Chung cư",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    id: "BUYER",
    label: "2. Người mua & Niềm tin",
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

export default function TinTingAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>("CONDO");
  const [condoOrders, setCondoOrders] = useState<Order[]>(
    INITIAL_DEMO_CONDO_ORDERS
  );
  const [selectedBuyerOrder, setSelectedBuyerOrder] = useState<Order>(
    INITIAL_DEMO_CONDO_ORDERS[0]
  );
  const [realtimeLive, setRealtimeLive] = useState(false);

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
      .channel("tinting-orders-realtime")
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
      {/* MoMo TechDay 2026 Neon Glassmorphism Hero Header */}
      <header className="bg-techday-hero relative overflow-hidden text-white shadow-md">
        {/* Dot Grid (góc trên trái) */}
        <div
          aria-hidden
          className="bg-dot-grid pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-70 [mask-image:radial-gradient(ellipse_at_top_left,black_20%,transparent_75%)]"
        />

        {/* Concentric Ripple Lines (khung bo góc đồng tâm mờ) */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-[3.5rem] border border-white/12 rotate-12"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-[2.5rem] border border-white/15 rotate-12"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-6 h-44 w-44 rounded-[1.8rem] border border-[#5CA9FB]/30 rotate-12"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-4 pb-3.5">
          {/* Top Brand Row + Floating 3D Keycaps (:) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-lg font-black text-[#7A0047] shadow-md ring-2 ring-[#FF2A85]/45">
                TT
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight text-techday-gradient">
                    Tin Ting
                  </h1>
                  <span className="glass-techday inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white/95">
                    <Sparkles className="h-3 w-3 text-[#5CA9FB] animate-twinkle" />
                    MoMo TechDay 2026
                  </span>
                </div>
                <p className="text-xs text-white/85">
                  1 Lõi AI – 2 Cổng vào • Chặn lừa đảo 2 chiều
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Floating 3D Neon Glassmorphism Keycaps ":" and ")" + Twinkling Sparkles */}
              <div
                aria-hidden
                className="relative hidden md:flex items-center gap-1.5 pr-2"
              >
                <span className="animate-twinkle text-xs text-[#F9A8D4] -mt-5">
                  ✦
                </span>
                <div className="glass-card animate-float flex h-10 w-10 items-center justify-center rounded-xl text-base font-black text-white ring-1 ring-[#FF2A85]/65">
                  :
                </div>
                <div className="glass-card animate-float-delayed flex h-10 w-10 items-center justify-center rounded-xl text-base font-black text-white ring-1 ring-[#5CA9FB]/75">
                  )
                </div>
                <span className="animate-twinkle-delayed text-sm text-[#5CA9FB] mt-5">
                  ✦
                </span>
              </div>

              <div className="glass-techday inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-white/95">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    realtimeLive
                      ? "text-emerald-300 animate-pulse"
                      : "text-[#5CA9FB]"
                  }`}
                />
                <span>
                  {realtimeLive ? "Supabase Realtime" : "Webhook Ready"}
                </span>
              </div>
            </div>
          </div>

          {/* Feathered Glow Ribbon (Tin ✦ Ting) */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="badge-techday-glow rounded-full px-5 py-1 font-bold shadow-xs">
              <strong className="text-[#7A0047]">Tin:</strong> Tin nhắn &amp;
              Niềm tin <span className="mx-1 text-[#A50064]">✦</span>{" "}
              <strong className="text-[#3B82F6]">Ting:</strong> Tiền về tự khớp
              đúng đơn, đủ số
            </span>
          </div>

          {/* 3-Tab Neon Glassmorphism Navigation */}
          <nav className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl bg-black/20 p-1.5 backdrop-blur-md border border-white/15">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#7A0047] shadow-md"
                      : "text-white/85 hover:bg-white/12 hover:text-white"
                  }`}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Light Clean Workspace (#F8FAFC / #FFFFFF) */}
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
