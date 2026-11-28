"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Building2, QrCode, Radio, Users } from "lucide-react";
import { KeycapPair } from "@/components/ui/KeycapPair";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { SparkleField } from "@/components/ui/SparkleField";
import { TinTingLogo } from "@/components/ui/TinTingLogo";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import {
  extractDeliveryContact,
  maskPIIBeforeAI,
  restoreOriginalComments,
} from "@/lib/privacy";
import { extractDeliveryTime } from "@/lib/core-engine";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  CustomerFlag,
  Order,
  OrderBatch,
  OrderBatchSource,
  PaymentTransaction,
} from "@/types/khop";
import type { FoodPost } from "@/features/community-feed/types";
import { AnalyticsView } from "@/features/analytics/AnalyticsView";
import { CommunityFeedView } from "@/features/community-feed/CommunityFeedView";
import type { BankConnectionConfig } from "@/features/condo-gate/BankConnectModal";
import { ALL_BATCHES, CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CustomerPayView } from "@/features/customer-pay/CustomerPayView";
import { AccountMenu } from "@/features/connect/AccountMenu";
import { ConnectStep } from "@/features/connect/ConnectStep";
import { ImportStep, type ImportedPostInfo } from "@/features/connect/ImportStep";
import { LoginStep } from "@/features/connect/LoginStep";
import { OnboardingLayout, type FlowStep } from "@/features/connect/OnboardingLayout";
import { ProcessStep, type RunPostImport } from "@/features/connect/ProcessStep";
import type {
  MomoUser,
  SocialComment,
  SocialConnection,
  SocialPost,
  TinTingSession,
} from "@/features/connect/types";
import {
  loadSession,
  postExcerpt,
  saveSession,
  shortSourceName,
} from "@/features/connect/utils";

type TabId = "CONDO" | "COMMUNITY" | "CUSTOMER" | "ANALYTICS";

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  roleHint: "SELLER" | "BUYER";
  icon: React.ReactNode;
}> = [
  {
    id: "CONDO",
    label: "Bếp & Đơn hàng",
    shortLabel: "Đơn hàng",
    roleHint: "SELLER",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    id: "COMMUNITY",
    label: "Bài viết",
    shortLabel: "Bài viết",
    roleHint: "SELLER",
    icon: <Users className="h-4 w-4" />,
  },
  {
    id: "ANALYTICS",
    label: "Báo cáo cuối ngày",
    shortLabel: "Báo cáo",
    roleHint: "SELLER",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    id: "CUSTOMER",
    label: "Góc Khách mua",
    shortLabel: "Khách mua",
    roleHint: "BUYER",
    icon: <QrCode className="h-4 w-4" />,
  },
];

const FB_NOTICES: Record<string, string> = {
  not_configured: "Máy chủ chưa cấu hình Meta App (FACEBOOK_APP_ID, FACEBOOK_APP_SECRET), nên chưa đăng nhập Facebook thật được.",
  denied: "Bạn đã từ chối cấp quyền trên Facebook.",
  invalid_state: "Phiên kết nối Facebook đã hết hạn, hãy thử lại.",
  error: "Kết nối Facebook không thành công, hãy thử lại.",
};

const socialBatchId = (post: SocialPost) => `social-${post.id}`;
const BATCH_SOURCES_KEY = "tinting.batchSources.v1";
const PARSED_COMMENTS_KEY = "tinting.parsedComments.v1";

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
  const [unmatchedTransactions, setUnmatchedTransactions] = useState<
    PaymentTransaction[]
  >([]);
  const [bankConfig, setBankConfig] = useState<BankConnectionConfig>({
    provider: "SEPAY",
    bankCode: "MB",
    accountNo: "0909123456",
    accountName: "NGUYEN THI LAN",
    connected: false,
  });
  const [customerFlags, setCustomerFlags] = useState<CustomerFlag[]>([]);
  const [realtimeLive, setRealtimeLive] = useState(false);

  // Đăng nhập MoMo → kết nối nền tảng → chọn bài viết → tạo đơn (giống luồng import của Vercel)
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<TinTingSession | null>(null);
  const [flowStep, setFlowStep] = useState<FlowStep | null>(null);
  const [importQueue, setImportQueue] = useState<SocialPost[]>([]);
  const [liveFacebook, setLiveFacebook] = useState(false);
  const [connectNotice, setConnectNotice] = useState<string | null>(null);
  // Bài viết gốc của từng đợt đơn, để tab Phân tích biết đăng ở đâu ra nhiều đơn
  const [batchSources, setBatchSources] = useState<Record<string, OrderBatchSource>>({});

  const rememberBatchSource = useCallback((source: OrderBatchSource) => {
    setBatchSources((prev) => {
      const next = { ...prev, [source.batchId]: source };
      try {
        window.localStorage.setItem(BATCH_SOURCES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PARSED_COMMENTS_KEY, JSON.stringify(parsedCommentIds));
    } catch {}
  }, [parsedCommentIds, hydrated]);

  const updateSession = useCallback((next: TinTingSession | null) => {
    setSession(next);
    saveSession(next);
  }, []);

  useEffect(() => {
    let current = loadSession();
    let step: FlowStep | null = null;
    try {
      const saved = window.localStorage.getItem(BATCH_SOURCES_KEY);
      if (saved) setBatchSources(JSON.parse(saved));
      const parsed = window.localStorage.getItem(PARSED_COMMENTS_KEY);
      if (parsed) setParsedCommentIds(JSON.parse(parsed));
    } catch {}

    // Quay về từ hộp thoại OAuth của Facebook thật
    const params = new URLSearchParams(window.location.search);
    const fb = params.get("fb");
    if (fb) {
      window.history.replaceState(null, "", window.location.pathname);
      if (fb === "connected" && current) {
        const connection: SocialConnection = {
          platform: "FACEBOOK",
          accountName: params.get("fbName") || "Facebook",
          mode: "LIVE",
          connectedAt: new Date().toISOString(),
        };
        current = {
          ...current,
          connections: [
            ...current.connections.filter((c) => c.platform !== "FACEBOOK"),
            connection,
          ],
        };
        saveSession(current);
        step = "IMPORT";
      } else {
        setConnectNotice(FB_NOTICES[fb] ?? FB_NOTICES.error);
        step = "CONNECT";
      }
    }

    if (!step) step = !current ? "LOGIN" : current.connections.length === 0 ? "CONNECT" : null;
    setSession(current);
    setFlowStep(step);
    setHydrated(true);

    fetch("/api/social/facebook?action=status")
      .then((r) => r.json())
      .then((d) => setLiveFacebook(Boolean(d.liveAvailable)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/orders?gate=CONDO")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.orders) && data.orders.length > 0) {
          setCondoOrders(withDeliveryContacts(data.orders));
        }
        if (Array.isArray(data.unmatchedTransactions)) {
          setUnmatchedTransactions(data.unmatchedTransactions);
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
  const handleOrdersParsed = (parsed: Order[], batch: OrderBatch) => {
    // Giờ giao: đọc từ comment gốc của khách nếu có (người bán sửa lại được trên thẻ đơn)
    const newOrders = parsed.map((o) =>
      o.deliveryTime ? o : { ...o, deliveryTime: extractDeliveryTime(o.rawComment) }
    );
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
            // Người bán xóa giờ giao thì gửi key deliveryTime: undefined; server không trả key này thì giữ bản trên máy
            deliveryTime: "deliveryTime" in updated ? updated.deliveryTime : local.deliveryTime,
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
      rememberBatchSource({
        batchId: batch.id,
        platform: "TINTING",
        sourceType: "COMMUNITY",
        sourceName: "Bài viết trên Tin Ting",
        title: post.title,
        commentCount: post.comments.length,
      });
      setParsedCommentIds((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] ?? []), ...fresh.map((c) => c.id)],
      }));
      setActiveTab("CONDO");
    }
  };

  const facebookConnection = session?.connections.find((c) => c.platform === "FACEBOOK");

  const importedPosts: Record<string, ImportedPostInfo> = {};
  for (const [postId, ids] of Object.entries(parsedCommentIds)) {
    if (!postId.startsWith("fb-") && !/^\d/.test(postId)) continue;
    const orders = condoOrders.filter((o) => o.batchId === `social-${postId}`).length;
    // Server khởi động lại thì đơn mất: khi đó coi như bài chưa nhập để người bán nhập lại được
    if (orders === 0) continue;
    importedPosts[postId] = { parsedCommentIds: ids, orders };
  }

  const runPostImport: RunPostImport = useCallback(
    async (post, report) => {
      report("COMMENTS");
      let comments: SocialComment[] | undefined = post.comments;
      if (!comments) {
        const mode = facebookConnection?.mode === "LIVE" ? "live" : "mock";
        const res = await fetch(
          `/api/social/facebook?action=comments&mode=${mode}&postId=${encodeURIComponent(post.id)}`
        );
        const data = await res.json();
        if (!Array.isArray(data.comments)) throw new Error(data.error ?? "Không lấy được bình luận");
        comments = data.comments as SocialComment[];
      }

      const batchId = socialBatchId(post);
      const stillHasOrders = condoOrders.some((o) => o.batchId === batchId);
      const done = new Set(stillHasOrders ? parsedCommentIds[post.id] ?? [] : []);
      const fresh = comments.filter((c) => !done.has(c.id));
      if (fresh.length === 0) {
        return {
          batchId,
          newComments: 0,
          masked: 0,
          orders: 0,
          lowConfidence: 0,
          duplicates: 0,
          engine: "none",
        };
      }

      report("MASKING");
      const { maskedText, tokenMap, totalMasked } = maskPIIBeforeAI(
        fresh.map((c) => `${c.author}: ${c.text}`).join("\n")
      );

      report("AI");
      const batch: OrderBatch = {
        id: batchId,
        label: `${shortSourceName(post)} · ${postExcerpt(post.message, 28)}`,
        kind: "POST",
      };
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateType: "CONDO",
          merchantProfile: "AUTO",
          maskedText,
          batch,
          postId: batchId,
        }),
      });
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.orders)) {
        throw new Error(data.error ?? "AI chưa lên được đơn");
      }
      const orders: Order[] = restoreOriginalComments(data.orders, tokenMap);
      if (orders.length > 0) handleOrdersParsed(orders, batch);
      rememberBatchSource({
        batchId,
        platform: "FACEBOOK",
        sourceType: post.sourceType,
        sourceName: post.sourceName,
        title: post.message.split("\n")[0],
        postedAt: post.createdAt,
        commentCount: comments.length,
        permalink: post.permalink,
      });
      setParsedCommentIds((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] ?? []), ...fresh.map((c) => c.id)],
      }));
      return {
        batchId,
        newComments: fresh.length,
        masked: totalMasked,
        orders: orders.length,
        lowConfidence: orders.filter((o) => o.confidenceMin < 0.8).length,
        duplicates: Number(data.skippedDuplicates ?? 0),
        engine: (data.engine as "groq" | "gemini" | "fallback") ?? "fallback",
      };
    },
    // handleOrdersParsed chỉ dùng setState nên không đổi giữa các lần render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [facebookConnection?.mode, parsedCommentIds, rememberBatchSource, condoOrders]
  );

  const handleLoggedIn = useCallback(
    (user: MomoUser) => {
      updateSession({ momoUser: user, connections: [] });
      setFlowStep("CONNECT");
    },
    [updateSession]
  );

  // Quay về dữ liệu demo ban đầu để chạy thử lại từ đầu
  const handleResetDemo = async () => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_demo" }),
    });
    const data = await res.json();
    if (!data.ok) return;
    setCondoOrders(withDeliveryContacts(data.orders ?? INITIAL_DEMO_CONDO_ORDERS));
    if (Array.isArray(data.flags)) setCustomerFlags(data.flags);
    setUnmatchedTransactions([]);
    setParsedCommentIds({});
    setBatchSources({});
    setActiveBatchId(ALL_BATCHES);
    try {
      window.localStorage.removeItem(BATCH_SOURCES_KEY);
      window.localStorage.removeItem(PARSED_COMMENTS_KEY);
    } catch {}
  };

  const handleLogout = () => {
    updateSession(null);
    fetch("/api/auth/facebook/logout", { method: "POST" }).catch(() => {});
    setConnectNotice(null);
    setFlowStep("LOGIN");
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

  if (!hydrated) {
    return <div className="min-h-screen bg-[#FBF7F9]" />;
  }

  if (flowStep) {
    const skip = (
      <button
        type="button"
        onClick={() => setFlowStep(null)}
        className="text-xs font-bold text-[#6B7280] hover:text-[#A50064] cursor-pointer"
      >
        {flowStep === "LOGIN" ? "Xem nhanh bản demo →" : "Vào bảng đơn hàng →"}
      </button>
    );
    return (
      <OnboardingLayout step={flowStep} aside={flowStep === "PROCESS" ? undefined : skip}>
        {flowStep === "LOGIN" && <LoginStep onLoggedIn={handleLoggedIn} />}
        {flowStep === "CONNECT" && (
          <ConnectStep
            connections={session?.connections ?? []}
            liveAvailable={liveFacebook}
            notice={connectNotice}
            onConnected={(connection) => {
              if (!session) return;
              updateSession({
                ...session,
                connections: [
                  ...session.connections.filter((c) => c.platform !== connection.platform),
                  connection,
                ],
              });
              setConnectNotice(null);
              setFlowStep("IMPORT");
            }}
            onContinue={() => setFlowStep("IMPORT")}
          />
        )}
        {flowStep === "IMPORT" && facebookConnection && (
          <ImportStep
            connection={facebookConnection}
            imported={importedPosts}
            onImport={(posts) => {
              setImportQueue(posts);
              setFlowStep("PROCESS");
            }}
          />
        )}
        {flowStep === "PROCESS" && (
          <ProcessStep
            posts={importQueue}
            runImport={runPostImport}
            onFinish={(firstBatchId) => {
              setFlowStep(null);
              setActiveTab("CONDO");
              setActiveBatchId(
                importQueue.length === 1 && firstBatchId ? firstBatchId : ALL_BATCHES
              );
            }}
          />
        )}
      </OnboardingLayout>
    );
  }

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
            className="cursor-pointer"
          >
            <TinTingLogo variant="badge" size="md" showWordmark />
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

          {/* Right Status Pill (Plain User Language) */}
          <div className="flex items-center gap-2">
            <AccountMenu
              session={session}
              onImportPosts={() => setFlowStep("IMPORT")}
              onManageConnections={() => setFlowStep(session ? "CONNECT" : "LOGIN")}
              onLogin={() => setFlowStep("LOGIN")}
              onLogout={handleLogout}
            />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                bankConfig.connected || realtimeLive
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <Radio
                className={`h-3.5 w-3.5 ${
                  bankConfig.connected || realtimeLive
                    ? "text-[#10B981] animate-pulse"
                    : "text-amber-600"
                }`}
              />
              <span className="hidden sm:inline">
                {bankConfig.connected || realtimeLive
                  ? "Tự động báo tiền về"
                  : "Chế độ Demo"}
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

        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 sm:py-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-3">
              <TinTingLogo variant="white" size="lg" showWordmark={false} />
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Tin <span className="text-[#6FA0FF]">Ting</span>
              </h1>
            </div>
            <span className="badge-techday-glow inline-block rounded-full px-4 py-1 text-xs sm:text-sm font-bold shadow-xs">
              Comment thành đơn · Tiền về tự khớp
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
            orders={
              session?.connections.some((c) => c.mode === "LIVE")
                ? condoOrders.filter((o) => o.batchId !== "demo")
                : condoOrders
            }
            isLiveMode={Boolean(
              session?.connections.some((c) => c.mode === "LIVE")
            )}
            unmatchedTransactions={unmatchedTransactions}
            bankConfig={bankConfig}
            onBankConfigChange={setBankConfig}
            onUnmatchedAdded={(tx) =>
              setUnmatchedTransactions((prev) => [tx, ...prev])
            }
            onUnmatchedAssigned={(txId, updatedOrder) => {
              setUnmatchedTransactions((prev) =>
                prev.filter((t) => t.id !== txId)
              );
              handleOrderUpdated(updatedOrder);
            }}
            onOrdersParsed={handleOrdersParsed}
            activeBatchId={activeBatchId}
            onSelectBatch={setActiveBatchId}
            onOrderUpdated={handleOrderUpdated}
            customerFlags={customerFlags}
            onFlagsChanged={setCustomerFlags}
            onResetDemo={handleResetDemo}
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
          <AnalyticsView
            orders={condoOrders}
            customerFlags={customerFlags}
            batchSources={batchSources}
            onOpenBatch={(batchId) => {
              setActiveBatchId(batchId);
              setActiveTab("CONDO");
            }}
            onImportPosts={() => setFlowStep(session ? (facebookConnection ? "IMPORT" : "CONNECT") : "LOGIN")}
          />
        )}
      </main>

      {/* Dark Wine Footer Band */}
      <footer className="mt-auto bg-[#2B0218] text-pink-100/80 border-t border-pink-900/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <TinTingLogo variant="badge" size="sm" showWordmark={false} />
            <div>
              <div className="text-sm font-extrabold tracking-tight text-white">
                Tin <span className="text-[#6FA0FF]">Ting</span>
              </div>
              <div className="text-[11px] text-pink-200/70">
                Phát triển bởi Đội Frozen III — Nguyễn Lê Bảo Đăng &amp; Lê Diễm Quỳnh Như
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-pink-200/80">
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              Tên, SĐT &amp; số phòng khách được ẩn an toàn
            </span>
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              Địa chỉ tự xóa sau khi giao
            </span>
            <span className="rounded-md bg-white/8 px-2.5 py-1 border border-white/10">
              Hỗ trợ SePay · Casso · payOS
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
