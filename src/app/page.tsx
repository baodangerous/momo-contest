"use client";

import React, { useEffect, useState } from "react";
import { Building2, Radio, ShieldCheck, Store, Users } from "lucide-react";
import { KeycapPair } from "@/components/ui/KeycapPair";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { SparkleField } from "@/components/ui/SparkleField";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { maskPIIBeforeAI } from "@/lib/privacy";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { Order } from "@/types/khop";
import { BuyerView } from "@/features/buyer-view/BuyerView";
import { CommunityFeedView } from "@/features/community-feed/CommunityFeedView";
import { CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CounterGateView } from "@/features/counter-gate/CounterGateView";

type TabId = "CONDO" | "COMMUNITY" | "BUYER" | "COUNTER";

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  {
    id: "CONDO",
    label: "Bếp & Bóc đơn",
    shortLabel: "Bếp AI",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    id: "COMMUNITY",
    label: "Cộng đồng",
    shortLabel: "Cộng đồng",
    icon: <Users className="h-4 w-4" />,
  },
  {
    id: "BUYER",
    label: "Người mua",
    shortLabel: "Người mua",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    id: "COUNTER",
    label: "Quầy Voice",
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

  const handleSendCommunityCommentsToKitchen = async (rawComments: string) => {
    const { maskedText } = maskPIIBeforeAI(rawComments);
    const res = await fetch("/api/parse-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gateType: "CONDO", maskedText }),
    });
    const data = await res.json();
    if (data.ok && Array.isArray(data.orders)) {
      handleOrdersParsed(data.orders);
      setActiveTab("CONDO");
    }
  };

  const unpaidAlertCount = condoOrders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  ).length;

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollProgress />

      {/* Crisp White Top Navigation Bar (Inspired by Official Design Language) */}
      <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-pink-100/80 shadow-2xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab("CONDO")}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#A50064] to-[#E1147B] text-sm font-black text-white shadow-xs">
              TT
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#A50064]">
              Tin Ting
            </span>
          </button>

          {/* Clean Center Tab Links with Magenta Active Underline */}
          <div className="hidden md:flex items-center gap-1">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold transition cursor-pointer ${
                    active
                      ? "text-[#A50064]"
                      : "text-[#4B5563] hover:text-[#1A0512]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === "CONDO" && unpaidAlertCount > 0 && (
                    <span className="rounded-full bg-[#EF4444] px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                      {unpaidAlertCount}
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-3 -bottom-2.5 h-0.5 rounded-full bg-gradient-to-r from-[#A50064] to-[#E1147B]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Status Pill */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 border border-pink-200/80 px-3 py-1 text-xs font-bold text-[#A50064]">
              <Radio
                className={`h-3.5 w-3.5 ${
                  realtimeLive ? "text-[#10B981] animate-pulse" : "text-[#E1147B]"
                }`}
              />
              <span className="hidden sm:inline">
                {realtimeLive ? "Realtime Live" : "Webhook Ready"}
              </span>
            </span>
          </div>
        </div>

        {/* Mobile Bottom-of-Nav Compact 4-Tab Bar */}
        <div className="grid grid-cols-4 gap-1 border-t border-slate-100 px-2 py-1.5 md:hidden">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#A50064] text-white"
                    : "text-[#6B7280] hover:bg-slate-50"
                }`}
              >
                {tab.icon}
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-Bleed Neon Glassmorphism Hero Banner */}
      <section className="bg-techday-hero relative w-full overflow-hidden text-white shadow-md">
        <SparkleField count={32} seed={2026} />
        <div
          aria-hidden
          className="bg-dot-grid pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-60 [mask-image:radial-gradient(ellipse_at_top_left,black_20%,transparent_75%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-[3.5rem] border border-white/12 rotate-12"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 h-60 w-60 rounded-[2.5rem] border border-[#5CA9FB]/30 rotate-12"
        />

        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 sm:py-7">
          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-techday-gradient">
              Tin Ting
            </h1>
            <span className="badge-techday-glow inline-block rounded-full px-5 py-1.5 text-xs sm:text-sm font-bold shadow-xs">
              <strong className="text-[#7A0047]">Tin:</strong> Tin nhắn &amp;
              Niềm tin <span className="mx-1 text-[#A50064]">✦</span>{" "}
              <strong className="text-[#3B82F6]">Ting:</strong> Tiền về tự khớp
            </span>
          </div>

          <div className="hidden sm:block">
            <KeycapPair compact />
          </div>
        </div>
      </section>

      {/* Clean Main Workspace */}
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-12">
        {activeTab === "CONDO" && (
          <CondoGateView
            orders={condoOrders}
            onOrdersParsed={handleOrdersParsed}
            onOrderUpdated={handleOrderUpdated}
            onOpenBuyerLink={handleOpenBuyerLink}
          />
        )}

        {activeTab === "COMMUNITY" && (
          <CommunityFeedView
            onSendCommentsToKitchen={handleSendCommunityCommentsToKitchen}
          />
        )}

        {activeTab === "BUYER" && (
          <BuyerView selectedOrder={selectedBuyerOrder} />
        )}

        {activeTab === "COUNTER" && <CounterGateView />}
      </main>

      {/* Dark Wine Footer Band */}
      <footer className="mt-auto bg-[#2B0218] text-pink-100/80 border-t border-pink-900/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#A50064] to-[#E1147B] text-xs font-black text-white shadow-xs">
              TT
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight text-white">
                Tin Ting
              </div>
              <div className="text-[11px] text-pink-200/70">
                Phát triển bởi Đội Frozen III — Nguyễn Lê Bảo Đăng &amp; Lê Diễm Quỳnh Như
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-pink-200/80">
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              Privacy-by-Design
            </span>
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              CSP Hardened
            </span>
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              Client-Side PII Masking
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
