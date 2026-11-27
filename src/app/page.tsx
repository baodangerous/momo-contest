"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Building2, QrCode, Radio, Users } from "lucide-react";
import { KeycapPair } from "@/components/ui/KeycapPair";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { SparkleField } from "@/components/ui/SparkleField";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import {
  extractDeliveryContact,
  maskPIIBeforeAI,
  restoreOriginalComments,
} from "@/lib/privacy";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { CustomerFlag, Order, OrderBatch } from "@/types/khop";
import type { FoodPost } from "@/features/community-feed/types";
import { AnalyticsView } from "@/features/analytics/AnalyticsView";
import { CommunityFeedView } from "@/features/community-feed/CommunityFeedView";
import { ALL_BATCHES, CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CustomerPayView } from "@/features/customer-pay/CustomerPayView";

type TabId = "CONDO" | "COMMUNITY" | "CUSTOMER" | "ANALYTICS";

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
    id: "CUSTOMER",
    label: "Khách thanh toán",
    shortLabel: "Thanh toán",
    icon: <QrCode className="h-4 w-4" />,
  },
  {
    id: "ANALYTICS",
    label: "Phân tích",
    shortLabel: "Phân tích",
    icon: <BarChart3 className="h-4 w-4" />,
  },
];

function withDeliveryContacts(orders: Order[]): Order[] {
  return orders.map((o) =>
    o.rawComment && o.status !== "DELIVERED"
      ? { ...o, delivery: extractDeliveryContact(o.rawComment) }
      : o
  );
}

export default function TinTingAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>("CONDO");
  const [activeBatchId, setActiveBatchId] = useState<string>(ALL_BATCHES);
  // Comment nào của bài viết đã được bóc thành đơn (để lần sau chỉ bóc comment mới)
  const [parsedCommentIds, setParsedCommentIds] = useState<Record<string, string[]>>({});
  const [condoOrders, setCondoOrders] = useState<Order[]>(
    INITIAL_DEMO_CONDO_ORDERS
  );
  const [customerFlags, setCustomerFlags] = useState<CustomerFlag[]>([]);
  const [realtimeLive, setRealtimeLive] = useState(false);

  useEffect(() => {
    fetch("/api/orders?gate=CONDO")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.orders) && data.orders.length > 0) {
          setCondoOrders(withDeliveryContacts(data.orders));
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

  useEffect(() => {
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.flags)) setCustomerFlags(data.flags);
      })
      .catch(() => {});
  }, []);

  // Bóc đơn mới thì cộng thêm vào danh sách, không thay thế các đợt cũ
  const handleOrdersParsed = (newOrders: Order[], batch: OrderBatch) => {
    const newIds = new Set(newOrders.map((o) => o.id));
    setCondoOrders((prev) => [...newOrders, ...prev.filter((o) => !newIds.has(o.id))]);
    setActiveBatchId(batch.id);
  };

  const handleOrderUpdated = (updated: Order) => {
    // Server chỉ giữ comment đã che PII và không giữ ảnh: giữ lại bản gốc trên trình duyệt
    // Khi đơn đã giao: tự hủy phòng/SĐT trên máy người bán (comment quay về bản đã che PII)
    const mergeLocal = (local: Order): Order =>
      updated.status === "DELIVERED"
        ? { ...updated, delivery: undefined, sourceImage: undefined }
        : {
            ...updated,
            rawComment: local.rawComment ?? updated.rawComment,
            sourceImage: local.sourceImage ?? updated.sourceImage,
            delivery: local.delivery ?? updated.delivery,
          };
    setCondoOrders((prev) =>
      prev.map((o) =>
        o.id === updated.id || o.orderCode === updated.orderCode
          ? mergeLocal(o)
          : o
      )
    );
  };

  const postBatchId = (post: FoodPost) => `post-${post.id}`;

  const handleOpenPostOrders = (post: FoodPost) => {
    setActiveBatchId(postBatchId(post));
    setActiveTab("CONDO");
  };

  const handleSendPostToKitchen = async (post: FoodPost) => {
    const done = new Set(parsedCommentIds[post.id] ?? []);
    const fresh = post.comments.filter((c) => !done.has(c.id));
    if (fresh.length === 0) {
      handleOpenPostOrders(post);
      return;
    }
    const rawComments = fresh.map((c) => `${c.author}: ${c.text}`).join("\n");
    const { maskedText, tokenMap } = maskPIIBeforeAI(rawComments);
    const batch: OrderBatch = { id: postBatchId(post), label: post.shopName, kind: "POST" };
    const res = await fetch("/api/parse-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gateType: "CONDO", maskedText, batch }),
    });
    const data = await res.json();
    if (data.ok && Array.isArray(data.orders)) {
      handleOrdersParsed(restoreOriginalComments(data.orders, tokenMap), batch);
      setParsedCommentIds((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] ?? []), ...fresh.map((c) => c.id)],
      }));
      setActiveTab("CONDO");
    }
  };

  const postOrderCounts: Record<string, number> = {};
  for (const o of condoOrders) {
    if (o.batchId?.startsWith("post-")) {
      const postId = o.batchId.slice(5);
      postOrderCounts[postId] = (postOrderCounts[postId] ?? 0) + 1;
    }
  }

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
            activeBatchId={activeBatchId}
            onSelectBatch={setActiveBatchId}
            onOrderUpdated={handleOrderUpdated}
            customerFlags={customerFlags}
            onFlagsChanged={setCustomerFlags}
          />
        )}

        {activeTab === "COMMUNITY" && (
          <CommunityFeedView
            orderCounts={postOrderCounts}
            parsedCommentIds={parsedCommentIds}
            onOpenPostOrders={handleOpenPostOrders}
            onSendPostToKitchen={handleSendPostToKitchen}
          />
        )}

        {activeTab === "CUSTOMER" && (
          <CustomerPayView
            orders={condoOrders}
            onOrderUpdated={handleOrderUpdated}
          />
        )}

        {activeTab === "ANALYTICS" && (
          <AnalyticsView orders={condoOrders} customerFlags={customerFlags} />
        )}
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
