"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Map as MapIcon,
  Plus,
  QrCode,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";
import {
  PaymentToastPill,
  type PaymentNotification,
} from "@/components/ui/PaymentToastPill";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { TinTingLogo } from "@/components/ui/TinTingLogo";
import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import {
  extractDeliveryContact,
  maskPIIBeforeAI,
  restoreOriginalComments,
} from "@/lib/privacy";
import { extractDeliveryTime, generateOrderCode } from "@/lib/core-engine";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  CustomerFlag,
  InquiryItem,
  Order,
  OrderBatch,
  OrderBatchSource,
  PaymentTransaction,
  ShopAliasEntry,
  TriageAction,
} from "@/types/khop";
import type { FoodPost } from "@/features/community-feed/types";
import { AnalyticsView } from "@/features/analytics/AnalyticsView";
import { CommunityFeedView } from "@/features/community-feed/CommunityFeedView";
import type { BankConnectionConfig } from "@/features/condo-gate/BankConnectModal";
import { ALL_BATCHES, CondoGateView } from "@/features/condo-gate/CondoGateView";
import { CustomerPayView } from "@/features/customer-pay/CustomerPayView";
import { DeliveryMapView } from "@/features/delivery-map/DeliveryMapView";
import { KitchenLocationModal } from "@/features/delivery-map/KitchenLocationModal";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import type { KitchenPoint } from "@/features/delivery-map/map-locations";
import { AccountMenu } from "@/features/connect/AccountMenu";
import { ConnectStep } from "@/features/connect/ConnectStep";
import { GroupSyncGuideModal } from "@/features/connect/GroupSyncGuideModal";
import { ImportPostModal, type ImportedScreenshot } from "@/features/connect/ImportPostModal";
import { ImportStep, type ImportedPostInfo } from "@/features/connect/ImportStep";
import { LoginStep } from "@/features/connect/LoginStep";
import { OnboardingLayout, type FlowStep } from "@/features/connect/OnboardingLayout";
import { ProcessStep, type RunPostImport } from "@/features/connect/ProcessStep";
import type {
  FacebookPageSummary,
  MomoUser,
  PostSourceType,
  SocialComment,
  SocialConnection,
  SocialPost,
  TinTingSession,
} from "@/features/connect/types";
import {
  loadSession,
  looksLikeSellingPost,
  postExcerpt,
  saveSession,
  shortSourceName,
} from "@/features/connect/utils";

type TabId = "MAP" | "CONDO" | "COMMUNITY" | "CUSTOMER" | "ANALYTICS";

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  roleHint: "SELLER" | "BUYER";
  icon: React.ReactNode;
}> = [
  {
    id: "MAP",
    label: "Bản đồ",
    shortLabel: "Bản đồ",
    roleHint: "SELLER",
    icon: <MapIcon className="h-4 w-4" />,
  },
  {
    id: "CONDO",
    label: "Đơn hàng",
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
    label: "Báo cáo",
    shortLabel: "Báo cáo",
    roleHint: "SELLER",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    id: "CUSTOMER",
    label: "Khách mua",
    shortLabel: "Khách mua",
    roleHint: "BUYER",
    icon: <QrCode className="h-4 w-4" />,
  },
];

const FB_NOTICES: Record<string, string> = {
  not_configured:
    "Đăng nhập Facebook tạm chưa bật trên máy chủ. Bạn nhập Tên quán ở trên để vào dùng ngay nhé.",
  denied:
    "Bạn vừa hủy kết nối Facebook. Bạn có thể thử lại hoặc nhập Tên quán ở trên để vào dùng ngay.",
  invalid_state:
    "Phiên đăng nhập Facebook đã hết hạn. Hãy bấm lại hoặc nhập Tên quán ở trên để vào dùng ngay.",
  error:
    "Không thể đăng nhập Facebook lúc này (có thể tài khoản chưa được cấp quyền thử nghiệm). Bạn nhập Tên quán ở trên để vào dùng ngay nhé.",
};

const socialBatchId = (post: SocialPost) => `social-${post.id}`;
const storageKey = (prefix: string, scope: string) => `tinting.${prefix}.v2.${scope}`;

function withDeliveryContacts(orders: Order[]): Order[] {
  return orders.map((o) =>
    o.rawComment && o.status !== "DELIVERED"
      ? { ...o, delivery: extractDeliveryContact(o.rawComment) }
      : o
  );
}

export default function TinTingAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>("MAP");
  const [activeBatchId, setActiveBatchId] = useState<string>(ALL_BATCHES);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [autoSyncToast, setAutoSyncToast] = useState<string | null>(null);
  const autoSyncRunningRef = useRef(false);
  const [parsedCommentIds, setParsedCommentIds] = useState<Record<string, string[]>>({});
  const [condoOrders, setCondoOrders] = useState<Order[]>([]);
  const [unmatchedTransactions, setUnmatchedTransactions] = useState<
    PaymentTransaction[]
  >([]);
  const [bankConfig, setBankConfig] = useState<BankConnectionConfig>({
    provider: "MOMO",
    bankCode: "MOMO",
    accountNo: "0909123456",
    accountName: "NGUYEN THI LAN",
    connected: false,
  });
  const [customerFlags, setCustomerFlags] = useState<CustomerFlag[]>([]);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [ordersHydratedScope, setOrdersHydratedScope] = useState<string | null>(null);

  // Luồng đăng nhập thật (Facebook OAuth Fanpage) tách biệt với chế độ Demo
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<TinTingSession | null>(null);
  const [flowStep, setFlowStep] = useState<FlowStep | null>(null);
  const [importQueue, setImportQueue] = useState<SocialPost[]>([]);
  const [liveFacebook, setLiveFacebook] = useState(false);
  const [connectNotice, setConnectNotice] = useState<string | null>(null);
  const [batchSources, setBatchSources] = useState<Record<string, OrderBatchSource>>({});
  // Lưu danh sách bài viết thật từ Fanpage của người dùng đang đăng nhập để hiển thị ở Tab Bài viết
  const [livePosts, setLivePosts] = useState<SocialPost[]>([]);
  // Lưu danh sách bài viết từ Group Facebook / bài cá nhân đồng bộ qua Tin Ting Extension v2.0
  const [syncedGroupPosts, setSyncedGroupPosts] = useState<SocialPost[]>([]);
  const [extensionVersion, setExtensionVersion] = useState<string | null>(null);
  const [groupGuideOpen, setGroupGuideOpen] = useState(false);
  const [importModal, setImportModal] = useState<{
    open: boolean;
    sourceType: PostSourceType;
    initialUrl?: string;
    initialText?: string;
  }>({
    open: false,
    sourceType: "PROFILE",
  });
  const [triageActions, setTriageActions] = useState<TriageAction[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [shopAliases, setShopAliases] = useState<ShopAliasEntry[]>([]);
  const shopAliasesRef = useRef<ShopAliasEntry[]>([]);
  const webhookSubscribedRef = useRef<string | null>(null);
  // Vị trí quán của người bán (quán thật): lưu theo từng tài khoản trên trình duyệt
  const [kitchenLocation, setKitchenLocation] = useState<KitchenPoint | null>(null);
  const [kitchenScopeLoaded, setKitchenScopeLoaded] = useState<string | null>(null);
  const [kitchenModal, setKitchenModal] = useState<{ open: boolean; firstTime: boolean }>({
    open: false,
    firstTime: false,
  });
  const [openPasteSignal, setOpenPasteSignal] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [paymentNotifications, setPaymentNotifications] = useState<PaymentNotification[]>([]);
  const condoOrdersRef = useRef<Order[]>([]);
  const pushPaymentNotification = useCallback(
    (customerName: string, amount: number, orderCode?: string) => {
      if (amount <= 0) return;
      const id = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setPaymentNotifications((prev) => [
        ...prev.slice(-2),
        { id, customerName, amount, orderCode },
      ]);
      window.setTimeout(() => {
        setPaymentNotifications((prev) => prev.filter((item) => item.id !== id));
      }, 5000);
    },
    []
  );
  const dismissPaymentNotification = useCallback((id: string) => {
    setPaymentNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);
  const [liveSyncWarning, setLiveSyncWarning] = useState<{
    warning: string;
    missingPermissions: string[];
    expired?: boolean;
  } | null>(null);
  const sessionRef = useRef<TinTingSession | null>(null);
  const parsedCommentIdsRef = useRef<Record<string, string[]>>({});
  const apiModeRef = useRef<"live" | "demo">("demo");
  const tenantScopeRef = useRef<string>("demo");

  const facebookConnection = session?.connections.find((c) => c.platform === "FACEBOOK");
  const hasLiveFanpage = facebookConnection?.mode === "LIVE";
  const isLiveMode = hasLiveFanpage || Boolean(session?.momoUser?.isReal);
  const tenantStorageScope = hasLiveFanpage
    ? `fb-${facebookConnection?.accountId || "live"}`
    : session?.momoUser?.isReal
      ? `shop-${session.momoUser.shopId || "local"}`
      : "demo";
  const apiMode = isLiveMode ? "live" : "demo";

  useEffect(() => {
    condoOrdersRef.current = condoOrders;
  }, [condoOrders]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    parsedCommentIdsRef.current = parsedCommentIds;
  }, [parsedCommentIds]);

  useEffect(() => {
    shopAliasesRef.current = shopAliases;
  }, [shopAliases]);

  useEffect(() => {
    apiModeRef.current = apiMode;
    tenantScopeRef.current = tenantStorageScope;
  }, [apiMode, tenantStorageScope]);

  const updateSession = useCallback((next: TinTingSession | null) => {
    sessionRef.current = next;
    setSession(next);
    saveSession(next);
  }, []);

  const rememberBatchSource = useCallback(
    (source: OrderBatchSource) => {
      setBatchSources((prev) => {
        const next = { ...prev, [source.batchId]: source };
        try {
          window.localStorage.setItem(
            storageKey("batchSources", tenantStorageScope),
            JSON.stringify(next)
          );
        } catch {}
        return next;
      });
    },
    [tenantStorageScope]
  );

  // Nạp vị trí quán đã lưu của tài khoản hiện tại
  useEffect(() => {
    if (!hydrated) return;
    let saved: KitchenPoint | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey("kitchenLocation", tenantStorageScope));
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) saved = parsed;
    } catch {}
    setKitchenLocation(saved);
    setKitchenScopeLoaded(tenantStorageScope);
  }, [hydrated, tenantStorageScope]);

  // Chỉ hỏi đặt vị trí quán 1 lần khi người dùng mở tab Bản đồ mà chưa có vị trí (không bật popup che màn hình lúc vừa đăng nhập)
  useEffect(() => {
    if (!hydrated || !isLiveMode || flowStep || kitchenLocation || activeTab !== "MAP") return;
    if (kitchenScopeLoaded !== tenantStorageScope) return;
    const askedKey = storageKey("kitchenLocationAsked", tenantStorageScope);
    try {
      if (window.sessionStorage.getItem(askedKey)) return;
      window.sessionStorage.setItem(askedKey, "1");
    } catch {}
    setKitchenModal({ open: true, firstTime: true });
  }, [hydrated, isLiveMode, flowStep, kitchenLocation, kitchenScopeLoaded, tenantStorageScope, activeTab]);

  const handleSaveKitchenLocation = useCallback(
    (point: KitchenPoint) => {
      setKitchenLocation(point);
      try {
        window.localStorage.setItem(
          storageKey("kitchenLocation", tenantStorageScope),
          JSON.stringify(point)
        );
      } catch {}
      setKitchenModal({ open: false, firstTime: false });
      setActiveTab("MAP");
      setAutoSyncToast("Đã lưu vị trí quán. Bản đồ giao hàng giờ tính từ quán của bạn.");
    },
    [tenantStorageScope]
  );

  // Lưu parsedCommentIds theo từng tài khoản riêng biệt
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        storageKey("parsedComments", tenantStorageScope),
        JSON.stringify(parsedCommentIds)
      );
    } catch {}
  }, [parsedCommentIds, hydrated, tenantStorageScope]);

  // Nạp metadata cục bộ (batchSources, parsedCommentIds, livePosts) theo đúng tài khoản hiện tại
  useEffect(() => {
    if (!hydrated) return;
    try {
      const savedSources = window.localStorage.getItem(
        storageKey("batchSources", tenantStorageScope)
      );
      setBatchSources(savedSources ? JSON.parse(savedSources) : {});

      const savedParsed = window.localStorage.getItem(
        storageKey("parsedComments", tenantStorageScope)
      );
      setParsedCommentIds(savedParsed ? JSON.parse(savedParsed) : {});

      const savedLivePosts = window.localStorage.getItem(
        storageKey("livePosts", tenantStorageScope)
      );
      setLivePosts(savedLivePosts ? JSON.parse(savedLivePosts) : []);

      const savedGroupPosts = window.localStorage.getItem(
        storageKey("groupPosts", tenantStorageScope)
      );
      setSyncedGroupPosts(savedGroupPosts ? JSON.parse(savedGroupPosts) : []);

      const savedAliases = window.localStorage.getItem(
        storageKey("shopAliases", tenantStorageScope)
      );
      setShopAliases(savedAliases ? JSON.parse(savedAliases) : []);
      setTriageActions([]);
      setInquiries([]);

      const savedBank = window.localStorage.getItem(
        storageKey("bankConfig", tenantStorageScope)
      );
      if (savedBank) {
        setBankConfig(JSON.parse(savedBank) as BankConnectionConfig);
      } else {
        setBankConfig({
          provider: "MOMO",
          bankCode: "MOMO",
          accountNo: "0909123456",
          accountName: "NGUYEN THI LAN",
          connected: false,
        });
      }
    } catch {
      setBatchSources({});
      setParsedCommentIds({});
      setLivePosts([]);
      setSyncedGroupPosts([]);
    }
    setActiveBatchId(ALL_BATCHES);
  }, [hydrated, tenantStorageScope]);

  // Khởi tạo phiên: xử lý callback OAuth Facebook thật + kiểm tra trạng thái cookie trên server
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let current = loadSession();
      let step: FlowStep | null = null;

      const params = new URLSearchParams(window.location.search);
      const fb = params.get("fb");
      const fbName = params.get("fbName");
      const fbId = params.get("fbId");
      const fbPage = params.get("fbPage");

      if (fb) {
        window.history.replaceState(null, "", window.location.pathname);
        if (fb === "connected") {
          const accountName = fbName || "Facebook";
          const connection: SocialConnection = {
            platform: "FACEBOOK",
            accountName,
            accountId: fbId || undefined,
            mode: "LIVE",
            connectedAt: new Date().toISOString(),
          };
          // Cho phép đăng nhập trực tiếp bằng Facebook mà KHÔNG cần đi qua bước giả lập MoMo trước
          const momoUser: MomoUser = current?.momoUser?.isReal
            ? {
                ...current.momoUser,
                shopName: current.momoUser.shopName || fbPage || accountName,
              }
            : {
                name: accountName,
                phoneMasked: "Facebook LIVE",
                shopName: fbPage || accountName,
                isReal: true,
              };
          current = {
            momoUser,
            connections: [
              ...(current?.connections ?? []).filter((c) => c.platform !== "FACEBOOK"),
              connection,
            ],
          };
          saveSession(current);
          setConnectNotice(null);
          // Vào thẳng bảng Đơn hàng (gọn và quen thuộc cho cả Facebook cá nhân lẫn Fanpage)
          step = null;
          setActiveTab("CONDO");
        } else {
          const baseMsg = FB_NOTICES[fb] ?? FB_NOTICES.error;
          setConnectNotice(baseMsg);
          step = current ? "CONNECT" : "LOGIN";
        }
      }

      // Kiểm tra song song phiên Facebook Fanpage (cookie tt_fb_*) và phiên Chủ quán mở (cookie tt_shop_*) trên server
      try {
        const [statusRes, shopRes] = await Promise.all([
          fetch("/api/social/facebook?action=status", { cache: "no-store" }),
          fetch("/api/auth/shop", { cache: "no-store" }),
        ]);
        const [statusData, shopData] = await Promise.all([
          statusRes.json().catch(() => ({})),
          shopRes.json().catch(() => ({})),
        ]);
        if (!cancelled) {
          setLiveFacebook(Boolean(statusData.liveAvailable));
          if (statusData.liveConnected && statusData.user?.id) {
            // Đồng bộ phiên Facebook thật từ cookie nếu người dùng mở tab mới hoặc chưa có session localStorage
            const existingFb = current?.connections.find((c) => c.platform === "FACEBOOK");
            if (
              !current ||
              !existingFb ||
              existingFb.mode !== "LIVE" ||
              existingFb.accountId !== statusData.user.id
            ) {
              const connection: SocialConnection = {
                platform: "FACEBOOK",
                accountName: statusData.user.name || "Facebook",
                accountId: statusData.user.id,
                mode: "LIVE",
                connectedAt: new Date().toISOString(),
              };
              current = {
                momoUser: current?.momoUser?.isReal
                  ? current.momoUser
                  : {
                      name: statusData.user.name || "Facebook",
                      phoneMasked: "Facebook LIVE",
                      shopName: statusData.user.name || "Cửa hàng Facebook",
                      isReal: true,
                    },
                connections: [
                  ...(current?.connections ?? []).filter((c) => c.platform !== "FACEBOOK"),
                  connection,
                ],
              };
              saveSession(current);
            }
          } else if (
            !fb &&
            current?.connections.some((c) => c.platform === "FACEBOOK" && c.mode === "LIVE")
          ) {
            // Cookie Facebook trên server đã hết hạn: gỡ trạng thái LIVE cũ để tránh báo sai
            current = {
              ...current,
              connections: current.connections.filter((c) => c.platform !== "FACEBOOK"),
            };
            saveSession(current);
            setConnectNotice("Phiên Facebook đã hết hạn, vui lòng đăng nhập lại Facebook.");
            step = "CONNECT";
          }

          // Khôi phục phiên Chủ quán từ cookie httpOnly (hỗ trợ mở tab mới & F5 không cần đăng nhập lại)
          if (shopData?.authenticated && shopData.shop?.id) {
            if (!current || !current.momoUser?.isReal || !current.momoUser.shopId) {
              current = {
                momoUser: {
                  shopId: shopData.shop.id,
                  name: shopData.shop.ownerName || shopData.shop.shopName,
                  shopName: shopData.shop.shopName,
                  phoneMasked: shopData.shop.phoneMasked || "Tài khoản chủ quán",
                  isReal: true,
                },
                connections: current?.connections ?? [],
              };
              saveSession(current);
            }
          }
        }
      } catch {
        // Bỏ qua lỗi mạng khi kiểm tra status
      }

      if (cancelled) return;
      if (!step) {
        step = !current
          ? "LOGIN"
          : current.momoUser.isReal || current.connections.length > 0
            ? null
            : "CONNECT";
      }
      setSession(current);
      setFlowStep(step);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Nạp danh sách đơn hàng, giao dịch chưa khớp và cảnh báo khách theo ĐÚNG tài khoản (LIVE vs DEMO)
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const localOrdersKey = storageKey("liveOrders", tenantStorageScope);

    fetch(`/api/orders?gate=CONDO&mode=${apiMode}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const serverOrders = Array.isArray(data.orders)
          ? isLiveMode
            ? (data.orders as Order[]).filter((o) => o.batchId !== "demo")
            : (data.orders as Order[])
          : [];

        if (isLiveMode && serverOrders.length === 0) {
          // Trên Vercel serverless (khi chưa nối Supabase), lambda lạnh có thể trả []:
          // khôi phục lại đơn của ĐÚNG tài khoản này từ localStorage để F5 không bị mất đơn
          try {
            const cachedRaw = window.localStorage.getItem(localOrdersKey);
            const cached = cachedRaw ? (JSON.parse(cachedRaw) as Order[]) : [];
            if (Array.isArray(cached) && cached.length > 0) {
              setCondoOrders(
                withDeliveryContacts(cached.filter((o) => o.batchId !== "demo"))
              );
            } else {
              setCondoOrders([]);
            }
          } catch {
            setCondoOrders([]);
          }
        } else {
          setCondoOrders(withDeliveryContacts(serverOrders));
        }

        setUnmatchedTransactions(
          Array.isArray(data.unmatchedTransactions) ? data.unmatchedTransactions : []
        );
        setOrdersHydratedScope(tenantStorageScope);
      })
      .catch(() => {
        if (cancelled) return;
        if (isLiveMode) {
          try {
            const cachedRaw = window.localStorage.getItem(localOrdersKey);
            const cached = cachedRaw ? (JSON.parse(cachedRaw) as Order[]) : [];
            setCondoOrders(
              Array.isArray(cached)
                ? withDeliveryContacts(cached.filter((o) => o.batchId !== "demo"))
                : []
            );
          } catch {
            setCondoOrders([]);
          }
        } else {
          setCondoOrders(INITIAL_DEMO_CONDO_ORDERS);
        }
        setOrdersHydratedScope(tenantStorageScope);
      });

    fetch(`/api/customers?mode=${apiMode}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setCustomerFlags(Array.isArray(data.flags) ? data.flags : []);
      })
      .catch(() => {
        if (!cancelled) setCustomerFlags([]);
      });

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const channel = supabase
      .channel(`tinting-orders-${tenantStorageScope}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const orderCode = String(row.order_code ?? "");
          const existing = condoOrdersRef.current.find((o) => o.orderCode === orderCode);
          const nextPaid = Number(row.paid_amount ?? existing?.paidAmount ?? 0);
          if (existing && nextPaid > existing.paidAmount) {
            pushPaymentNotification(
              existing.customerAlias,
              nextPaid - existing.paidAmount,
              existing.orderCode
            );
          }
          setCondoOrders((prev) =>
            prev.map((o) =>
              o.orderCode === orderCode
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
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [hydrated, apiMode, isLiveMode, tenantStorageScope]);

  // Danh sách đơn hiển thị thống nhất trên cả 4 tab (chặn tuyệt đối đơn demo lọt vào phiên thật)
  const visibleOrders = useMemo(
    () => (isLiveMode ? condoOrders.filter((o) => o.batchId !== "demo") : condoOrders),
    [condoOrders, isLiveMode]
  );

  // Lưu bản đệm đơn hàng LIVE theo từng tài khoản (chỉ ghi SAU khi đã nạp xong để F5 không ghi đè rỗng!)
  useEffect(() => {
    if (!hydrated || !isLiveMode || ordersHydratedScope !== tenantStorageScope) return;
    try {
      const compact = visibleOrders.map(({ sourceImage: _img, ...rest }) => rest);
      window.localStorage.setItem(
        storageKey("liveOrders", tenantStorageScope),
        JSON.stringify(compact)
      );
    } catch {}
  }, [visibleOrders, hydrated, isLiveMode, ordersHydratedScope, tenantStorageScope]);

  // Bóc đơn mới thì cộng thêm vào danh sách, không trùng ID
  const handleOrdersParsed = (parsed: Order[], batch: OrderBatch, focusBatch = false) => {
    const newOrders = parsed.map((o) =>
      o.deliveryTime ? o : { ...o, deliveryTime: extractDeliveryTime(o.rawComment) }
    );
    const newIds = new Set(newOrders.map((o) => o.id));
    setCondoOrders((prev) => [...newOrders, ...prev.filter((o) => !newIds.has(o.id))]);
    if (focusBatch) {
      setActiveBatchId(batch.id);
    }
    if ((batch.kind === "PASTE" || batch.kind === "FILE") && newOrders.length > 0) {
      rememberBatchSource({
        batchId: batch.id,
        platform: "TINTING",
        sourceType: "GROUP",
        sourceName: batch.kind === "FILE" ? "Ảnh / File nhập tay" : "Bài Group / Dán bình luận",
        title: batch.label,
        postedAt: new Date().toISOString(),
        commentCount: newOrders.length,
      });
    }
  };

  const handleOrderUpdated = (updated: Order) => {
    const existing = condoOrdersRef.current.find(
      (o) => o.id === updated.id || o.orderCode === updated.orderCode
    );
    if (existing && updated.paidAmount > existing.paidAmount) {
      pushPaymentNotification(
        updated.customerAlias || existing.customerAlias,
        updated.paidAmount - existing.paidAmount,
        updated.orderCode
      );
    }
    // Active Learning: nếu chủ quán sửa tên món -> tự học từ viết tắt vào ShopAliasDictionary của quán!
    if (existing) {
      const learned: ShopAliasEntry[] = [];
      for (const nextIt of updated.items) {
        const prevIt = existing.items.find((i) => i.id === nextIt.id);
        if (!prevIt) continue;
        const oldClean = prevIt.name.replace(/\s*\(\?\)\s*/g, "").trim();
        const newClean = nextIt.name.replace(/\s*\(\?\)\s*/g, "").trim();
        if (
          oldClean.length >= 2 &&
          newClean.length >= 2 &&
          oldClean.toLowerCase() !== newClean.toLowerCase()
        ) {
          learned.push({
            raw: oldClean,
            canonical: newClean,
            updatedAt: new Date().toISOString(),
          });
        }
      }
      if (learned.length > 0) {
        setShopAliases((prev) => {
          const map = new Map(prev.map((a) => [a.raw.toLowerCase(), a]));
          for (const entry of learned) map.set(entry.raw.toLowerCase(), entry);
          const next = Array.from(map.values()).slice(-80);
          try {
            window.localStorage.setItem(
              storageKey("shopAliases", tenantScopeRef.current),
              JSON.stringify(next)
            );
          } catch {}
          return next;
        });
      }
    }
    const mergeLocal = (local: Order): Order =>
      updated.status === "DELIVERED"
        ? { ...updated, delivery: undefined, sourceImage: undefined }
        : {
            ...updated,
            rawComment: local.rawComment ?? updated.rawComment,
            sourceImage: local.sourceImage ?? updated.sourceImage,
            delivery: local.delivery ?? updated.delivery,
            deliveryTime: "deliveryTime" in updated ? updated.deliveryTime : local.deliveryTime,
          };
    setCondoOrders((prev) =>
      prev.map((o) =>
        o.id === updated.id || o.orderCode === updated.orderCode ? mergeLocal(o) : o
      )
    );
  };

  const handlePostsLoaded = useCallback(
    (loadedPosts: SocialPost[], loadedPages: FacebookPageSummary[]) => {
      if (!hasLiveFanpage) return;
      setLivePosts((prev) => {
        const prevMap = new Map(prev.map((p) => [p.id, p]));
        const merged = loadedPosts.map((p) => {
          const old = prevMap.get(p.id);
          return old
            ? {
                ...p,
                autoSync: old.autoSync ?? p.autoSync ?? true,
                comments: old.comments && old.comments.length > 0 ? old.comments : p.comments,
              }
            : p;
        });
        try {
          window.localStorage.setItem(
            storageKey("livePosts", tenantStorageScope),
            JSON.stringify(merged)
          );
        } catch {}
        return merged;
      });
      // Chỉ cập nhật session khi danh sách Fanpage hoặc tên quán THỰC SỰ thay đổi (tránh vòng lặp re-render)
      const currentSession = sessionRef.current;
      if (loadedPages.length > 0 && currentSession) {
        const firstPage = loadedPages[0];
        const currentFb = currentSession.connections.find((c) => c.platform === "FACEBOOK");
        const prevSig = (currentFb?.pages ?? []).map((p) => `${p.id}:${p.name}`).join("|");
        const nextSig = loadedPages.map((p) => `${p.id}:${p.name}`).join("|");
        const shouldUpdateShopName =
          (currentSession.momoUser.shopName === currentSession.momoUser.name ||
            currentSession.momoUser.shopName === "Cửa hàng Facebook") &&
          currentSession.momoUser.shopName !== firstPage.name;
        if (prevSig !== nextSig || shouldUpdateShopName) {
          const nextConnections = currentSession.connections.map((c) =>
            c.platform === "FACEBOOK" ? { ...c, pages: loadedPages } : c
          );
          updateSession({
            momoUser: shouldUpdateShopName
              ? { ...currentSession.momoUser, shopName: firstPage.name }
              : currentSession.momoUser,
            connections: nextConnections,
          });
        }
      }
    },
    [hasLiveFanpage, tenantStorageScope, updateSession]
  );

  const upsertSyncedPost = useCallback((post: SocialPost) => {
    setSyncedGroupPosts((prev) => {
      const existing = prev.find((item) => item.id === post.id);
      const mergedComments = [...(existing?.comments ?? []), ...(post.comments ?? [])];
      const uniqueComments = Array.from(
        new Map(mergedComments.map((c) => [c.id, c])).values()
      );
      const mergedPost: SocialPost = {
        ...existing,
        ...post,
        autoSync: post.autoSync ?? existing?.autoSync ?? true,
        comments: uniqueComments,
        commentCount: Math.max(
          existing?.commentCount ?? 0,
          post.commentCount ?? 0,
          uniqueComments.length
        ),
      };
      const next = [mergedPost, ...prev.filter((item) => item.id !== post.id)].slice(0, 40);
      try {
        window.localStorage.setItem(
          storageKey("groupPosts", tenantScopeRef.current),
          JSON.stringify(next)
        );
      } catch {}
      return next;
    });
  }, []);

  const handleRefreshLivePosts = useCallback(async () => {
    if (!hasLiveFanpage) return;
    const res = await fetch("/api/social/facebook?action=posts&mode=live", {
      cache: "no-store",
    });
    const data = await res.json();
    if (res.status === 401) {
      setLiveSyncWarning({
        warning: data.error || "Phiên đăng nhập Facebook đã hết hạn, vui lòng đăng nhập lại.",
        missingPermissions: [],
        expired: true,
      });
      return;
    }
    if (res.ok && Array.isArray(data.posts)) {
      const missingPerms: string[] = Array.isArray(data.missingPermissions)
        ? data.missingPermissions
        : [];
      if (data.warning || missingPerms.length > 0) {
        setLiveSyncWarning({
          warning:
            typeof data.warning === "string"
              ? data.warning
              : "Tài khoản Facebook còn thiếu quyền đọc bài viết/bình luận Fanpage.",
          missingPermissions: missingPerms,
        });
      } else {
        setLiveSyncWarning(null);
      }
      handlePostsLoaded(data.posts as SocialPost[], data.pages ?? []);
    }
  }, [hasLiveFanpage, handlePostsLoaded]);

  const postBatchId = (post: FoodPost) => `post-${post.id}`;

  const handleOpenPostOrders = (post: FoodPost) => {
    setActiveBatchId(postBatchId(post));
    setActiveTab("CONDO");
  };

  const handleSendPostToKitchen = async (
    post: FoodPost,
    options?: { stayOnTab?: boolean }
  ) => {
    const done = new Set(parsedCommentIds[post.id] ?? []);
    const fresh = post.comments.filter((c) => !done.has(c.id));
    if (fresh.length === 0) {
      if (!options?.stayOnTab) handleOpenPostOrders(post);
      return;
    }
    const rawComments = fresh.map((c) => `${c.author}: ${c.text}`).join("\n");
    const { maskedText, tokenMap } = maskPIIBeforeAI(rawComments);
    const batch: OrderBatch = { id: postBatchId(post), label: post.shopName, kind: "POST" };
    const postMenuSummary = [
      post.title,
      post.description,
      ...post.menuItems.map((m) => `- ${m.name}: ${m.price}đ`),
    ].join("\n");
    const res = await fetch("/api/parse-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gateType: "CONDO",
        mode: apiMode,
        maskedText,
        postContent: postMenuSummary,
        batch,
        postId: batch.id,
      }),
    });
    const data = await res.json();
    if (data.ok && Array.isArray(data.orders)) {
      const parsed: Order[] = restoreOriginalComments(data.orders as Order[], tokenMap);
      handleOrdersParsed(parsed, batch);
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
      setLastSyncedAt(
        new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
      if (parsed.length > 0) {
        setAutoSyncToast(
          `Vừa tự động lên ${parsed.length} đơn mới từ "${post.shopName}" & ghim lên Bản đồ giao`
        );
      }
      if (!options?.stayOnTab) {
        setActiveTab("CONDO");
      }
    }
  };

  const importedPosts: Record<string, ImportedPostInfo> = {};
  for (const [postId, ids] of Object.entries(parsedCommentIds)) {
    if (
      !postId.startsWith("fb-") &&
      !postId.startsWith("group-") &&
      !postId.startsWith("profile-") &&
      !postId.startsWith("page-") &&
      !/^\d/.test(postId)
    ) {
      continue;
    }
    const orders = visibleOrders.filter((o) => o.batchId === `social-${postId}`).length;
    if (orders === 0 && ids.length === 0) continue;
    importedPosts[postId] = { parsedCommentIds: ids, orders };
  }

  const runPostImport: RunPostImport = useCallback(
    async (post, report) => {
      report("COMMENTS");
      let comments: SocialComment[] = Array.isArray(post.comments) ? [...post.comments] : [];
      const shouldFetchGraph =
        facebookConnection?.mode === "LIVE"
          ? post.importedVia !== "EXTENSION" &&
            post.importedVia !== "MANUAL" &&
            post.sourceDetail !== "Đồng bộ qua Tin Ting Extension"
          : comments.length === 0 && Boolean(facebookConnection);

      if (shouldFetchGraph) {
        const mode = facebookConnection?.mode === "LIVE" ? "live" : "mock";
        const res = await fetch(
          `/api/social/facebook?action=comments&mode=${mode}&postId=${encodeURIComponent(post.id)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.comments)) {
          // Nếu bài đã có comment cục bộ thì vẫn dùng bình luận cục bộ thay vì lỗi
          if (comments.length === 0) {
            throw new Error(data.error ?? "Không lấy được bình luận từ Facebook");
          }
        } else {
          const fetched = data.comments as SocialComment[];
          const mergedMap = new Map<string, SocialComment>();
          for (const c of [...comments, ...fetched]) mergedMap.set(c.id, c);
          comments = Array.from(mergedMap.values());
          // Lưu lại danh sách bình luận mới nhất lên thẻ bài viết
          setLivePosts((prev) =>
            prev.map((item) =>
              item.id === post.id
                ? { ...item, comments, commentCount: Math.max(item.commentCount, comments.length) }
                : item
            )
          );
        }
      }

      const batchId = socialBatchId(post);
      // Đọc từ ref để tránh closure cũ khi chạy vòng lặp đồng bộ tự động liên tiếp
      const done = new Set(parsedCommentIdsRef.current[post.id] ?? []);
      const fresh = comments.filter((c) => c?.text?.trim() && !done.has(c.id));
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
      const currentMode = apiModeRef.current;
      const res = await fetch("/api/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateType: "CONDO",
          mode: currentMode,
          merchantProfile: "AUTO",
          maskedText,
          commentsMeta: fresh.map((c) => ({
            id: c.id,
            author: c.author,
            text: maskPIIBeforeAI(c.text).maskedText,
            createdAt: c.createdAt,
            parentCommentId: c.parentCommentId,
            isPostAuthor: c.isPostAuthor,
            editHash: c.editHash,
          })),
          // Gửi kèm toàn bộ nội dung bài đăng bán hàng + thực đơn đã xác nhận + từ điển học theo quán
          postContent: post.message,
          confirmedMenu: post.detectedMenu,
          shopAliases: shopAliasesRef.current,
          existingOrders: condoOrdersRef.current.slice(0, 80),
          batch,
          postId: batchId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !Array.isArray(data.orders)) {
        throw new Error(data.error ?? "AI chưa lên được đơn");
      }
      if (Array.isArray(data.triageActions) && data.triageActions.length > 0) {
        const incomingTriage = data.triageActions as TriageAction[];
        setTriageActions((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const t of incomingTriage) {
            if (!byId.has(t.id)) byId.set(t.id, t);
          }
          return Array.from(byId.values()).slice(-30);
        });
      }
      if (Array.isArray(data.inquiries) && data.inquiries.length > 0) {
        const incomingInq = data.inquiries as InquiryItem[];
        setInquiries((prev) => {
          const byId = new Map(prev.map((iq) => [iq.id, iq]));
          for (const iq of incomingInq) byId.set(iq.id, iq);
          return Array.from(byId.values()).slice(-50);
        });
      }
      if (
        (!post.detectedMenu || post.detectedMenu.length === 0) &&
        Array.isArray(data.postContext?.menu) &&
        data.postContext.menu.length > 0
      ) {
        const extractedChips = (data.postContext.menu as Array<{ name: string; unitPrice: number; defaultUnit?: string }>)
          .slice(0, 8)
          .map((m) => ({ name: m.name, unitPrice: m.unitPrice, defaultUnit: m.defaultUnit }));
        upsertSyncedPost({ ...post, detectedMenu: extractedChips });
      }
      const orders: Order[] = restoreOriginalComments(data.orders, tokenMap);
      const duplicates = Number(data.skippedDuplicates ?? 0);
      if (orders.length > 0) {
        handleOrdersParsed(orders, batch);
      } else if (duplicates > 0) {
        // Các đơn đã tồn tại sẵn trên server/Supabase (chống trùng): nạp lại đúng theo mode hiện tại
        try {
          const syncRes = await fetch(`/api/orders?gate=CONDO&mode=${currentMode}`, {
            cache: "no-store",
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            if (Array.isArray(syncData.orders) && syncData.orders.length > 0) {
              const cleaned =
                currentMode === "live"
                  ? (syncData.orders as Order[]).filter((o) => o.batchId !== "demo")
                  : (syncData.orders as Order[]);
              if (cleaned.length > 0) setCondoOrders(withDeliveryContacts(cleaned));
            }
          }
        } catch {}
      }
      rememberBatchSource({
        batchId,
        platform: "FACEBOOK",
        sourceType: post.sourceType,
        sourceName: post.sourceName,
        title: post.message.split("\n")[0],
        postedAt: post.createdAt,
        commentCount: Math.max(post.commentCount, comments.length),
        permalink: post.permalink,
      });
      const nextParsedIds = Array.from(
        new Set([...(parsedCommentIdsRef.current[post.id] ?? []), ...fresh.map((c) => c.id)])
      );
      parsedCommentIdsRef.current = {
        ...parsedCommentIdsRef.current,
        [post.id]: nextParsedIds,
      };
      setParsedCommentIds((prev) => ({
        ...prev,
        [post.id]: Array.from(new Set([...(prev[post.id] ?? []), ...fresh.map((c) => c.id)])),
      }));
      return {
        batchId,
        newComments: fresh.length,
        masked: totalMasked,
        orders: orders.length,
        lowConfidence: orders.filter((o) => o.confidenceMin < 0.8).length,
        duplicates,
        engine: (data.engine as "groq" | "gemini" | "fallback") ?? "fallback",
      };
    },
    // handleOrdersParsed chỉ dùng setState nên không đổi giữa các lần render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [facebookConnection?.mode, Boolean(facebookConnection), rememberBatchSource]
  );

  // Đồng bộ nhanh 1 bài (Fanpage / Trang cá nhân / Nhóm Facebook) ngay từ Tab Bài viết
  const handleSyncLivePost = useCallback(
    async (post: SocialPost) => {
      const result = await runPostImport(post, () => {});
      setLastSyncedAt(
        new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      if (result.orders > 0) {
        setAutoSyncToast(
          `Ting! Vừa lên thêm ${result.orders} đơn mới từ "${post.sourceName}"!`
        );
      } else if (result.duplicates > 0) {
        setAutoSyncToast(
          `Đã có sẵn ${result.duplicates} đơn trong bảng đơn hàng (chống trùng tự động).`
        );
      } else if (result.newComments === 0) {
        setAutoSyncToast("Bài viết hiện chưa có bình luận mới cần quét.");
      } else {
        setAutoSyncToast(
          `Đã quét ${result.newComments} bình luận mới — không phải bình luận đặt món (tự động bỏ qua).`
        );
      }
    },
    [runPostImport]
  );

  // Import bài viết mới (Fanpage / Trang cá nhân / Nhóm Facebook / Multi-Screenshot / Soạn 30s) từ modal
  const handleManualPostImported = useCallback(
    async (post: SocialPost, autoParseNow: boolean, screenshots?: ImportedScreenshot[]) => {
      upsertSyncedPost(post);
      rememberBatchSource({
        batchId: socialBatchId(post),
        platform: "FACEBOOK",
        sourceType: post.sourceType,
        sourceName: post.sourceName,
        title: post.message.split("\n")[0],
        postedAt: post.createdAt,
        commentCount: post.commentCount,
        permalink: post.permalink,
      });

      const modeLabel =
        post.sourceType === "GROUP"
          ? "Nhóm Facebook"
          : post.sourceType === "PROFILE"
            ? "Trang cá nhân"
            : "Fanpage";

      if (flowStep === "IMPORT" || flowStep === "CONNECT") {
        setFlowStep(null);
        setActiveTab("COMMUNITY");
      }

      if (screenshots && screenshots.length > 0) {
        const batchId = socialBatchId(post);
        const batch: OrderBatch = {
          id: batchId,
          label: `${shortSourceName(post)} · ${postExcerpt(post.message, 28)}`,
          kind: "POST",
        };
        setAutoSyncToast(
          `Đang ghép ${screenshots.length} ảnh chụp màn hình & khử trùng bình luận mép ảnh…`
        );
        void fetch("/api/parse-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gateType: "CONDO",
            mode: apiModeRef.current,
            merchantProfile: "AUTO",
            postContent: post.message,
            confirmedMenu: post.detectedMenu,
            shopAliases: shopAliasesRef.current,
            existingOrders: condoOrdersRef.current.slice(0, 80),
            images: screenshots.map((s) => ({ base64: s.base64, mimeType: s.mimeType })),
            menuImages: post.message.length < 40 ? screenshots.slice(0, 1).map((s) => ({ base64: s.base64, mimeType: s.mimeType })) : undefined,
            batch,
            postId: batchId,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok && Array.isArray(data.orders) && data.orders.length > 0) {
              const withImg = (data.orders as Order[]).map((o) => ({
                ...o,
                sourceImage: screenshots[0]?.previewUrl,
              }));
              handleOrdersParsed(withImg, batch);
              setAutoSyncToast(
                `Ting! Đã đọc ${screenshots.length} ảnh chụp & tự động lên +${withImg.length} đơn mới!`
              );
            } else {
              setAutoSyncToast(
                data.error || `Đã lưu bài "${post.sourceName}" (chưa thấy đơn rõ trong ảnh chụp).`
              );
            }
          })
          .catch(() => {
            setAutoSyncToast(`Đã lưu bài "${post.sourceName}", vui lòng thử đọc lại ảnh sau vài giây.`);
          });
        return;
      }

      if (autoParseNow && post.comments && post.comments.length > 0) {
        setAutoSyncToast(
          `Đã import bài ${modeLabel} "${post.sourceName}" — đang tự động che PII & bóc đơn…`
        );
        // Chạy AI ở nền để đóng modal ngay lập tức, tạo cảm giác mượt mà
        void runPostImport(post, () => {})
          .then((result) => {
            setLastSyncedAt(
              new Date().toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            );
            if (result.orders > 0) {
              setAutoSyncToast(
                `Ting! Đã import bài ${modeLabel} "${post.sourceName}" & tự động lên +${result.orders} đơn mới!`
              );
            } else {
              setAutoSyncToast(
                `Đã import bài ${modeLabel} "${post.sourceName}" (đã quét ${result.newComments} bình luận, tự động bật theo dõi đơn mới).`
              );
            }
          })
          .catch((err) => {
            setAutoSyncToast(
              `Đã import bài "${post.sourceName}", nhưng chưa bóc được bình luận: ${err instanceof Error ? err.message : "thử lại sau"}`
            );
          });
      } else if (post.importedVia === "COMPOSER") {
        setAutoSyncToast(
          `Đã copy bài bán "${post.sourceName}" & lưu thực đơn chuẩn 100% — dán lên Group FB / Zalo ngay!`
        );
      } else {
        setAutoSyncToast(
          `Đã import bài ${modeLabel} "${post.sourceName}" — đang bật tự động lên đơn khi có bình luận mới!`
        );
      }
    },
    // handleOrdersParsed chỉ dùng setState
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [upsertSyncedPost, rememberBatchSource, runPostImport, flowStep]
  );

  // Áp dụng thẻ 🟡 Cần xác nhận 1 chạm (Sửa đơn · Hủy đơn · Đặt "như cũ" · Hết món)
  const handleApplyTriageAction = useCallback(async (action: TriageAction) => {
    if (action.kind === "SOLD_OUT" && action.proposedPatch?.soldOutItem) {
      const hint = action.proposedPatch.soldOutItem.toLowerCase();
      setSyncedGroupPosts((prev) =>
        prev.map((p) => {
          if (p.id !== action.postId && `social-${p.id}` !== action.postId) return p;
          const nextMenu = (p.detectedMenu ?? []).map((m) =>
            m.name.toLowerCase().includes(hint) ? { ...m, soldOut: true } : m
          );
          return { ...p, detectedMenu: nextMenu };
        })
      );
      setTriageActions((prev) =>
        prev.map((t) => (t.id === action.id ? { ...t, status: "APPLIED" } : t))
      );
      setAutoSyncToast(`Đã đánh dấu hết món "${action.proposedPatch.soldOutItem}".`);
      return;
    }

    if (action.kind === "REPEAT" && action.proposedPatch?.repeatItems?.length) {
      const loc = action.proposedPatch.repeatLocation || "Điểm giao chung";
      const items = action.proposedPatch.repeatItems.map((it, i) => ({
        ...it,
        id: `rep-${Date.now()}-${i}`,
        confidence: 1,
      }));
      const total = Math.round(items.reduce((s, it) => s + it.qty * it.unitPrice, 0));
      const batchId = action.postId.startsWith("social-") ? action.postId : `social-${action.postId}`;
      const newOrder: Order = {
        id: `ord-repeat-${Date.now()}`,
        sellerId: tenantScopeRef.current,
        gateType: "CONDO",
        orderCode: generateOrderCode("CONDO", loc, condoOrdersRef.current.length + 1),
        customerAlias: action.author,
        buildingOrTable: loc,
        items,
        totalAmount: total,
        paidAmount: 0,
        status: "PENDING",
        confidenceMin: 1,
        rawComment: `${action.author}: ${action.rawText}`,
        batchId,
        batchLabel: action.postTitle || "Đơn lặp lại",
        batchKind: "POST",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      handleOrdersParsed([newOrder], { id: batchId, label: action.postTitle || "Đơn lặp lại", kind: "POST" });
      void fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: newOrder }),
      }).catch(() => {});
      setTriageActions((prev) =>
        prev.map((t) => (t.id === action.id ? { ...t, status: "APPLIED" } : t))
      );
      setAutoSyncToast(`Ting! Đã chốt đơn lặp lại cho ${action.author} (${newOrder.orderCode}).`);
      return;
    }

    const target = condoOrdersRef.current.find(
      (o) => o.id === action.targetOrderId || (action.targetOrderCode && o.orderCode === action.targetOrderCode)
    );
    if (!target) {
      setTriageActions((prev) =>
        prev.map((t) => (t.id === action.id ? { ...t, status: "DISMISSED" } : t))
      );
      return;
    }

    if (action.kind === "CANCEL") {
      const updated: Order = {
        ...target,
        status: "BOOMED",
        boomedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      handleOrderUpdated(updated);
      void fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: updated }),
      }).catch(() => {});
      setAutoSyncToast(`Đã xác nhận hủy đơn ${target.orderCode} của ${target.customerAlias}.`);
    } else if (action.kind === "AMEND") {
      let nextItems = target.items.map((it) => ({ ...it }));
      if (action.proposedPatch?.setQty && action.proposedPatch.setQty > 0 && nextItems.length > 0) {
        nextItems[0] = {
          ...nextItems[0],
          qty: action.proposedPatch.setQty,
          confidence: 1,
          note: [nextItems[0].note, "Khách đổi SL"].filter(Boolean).join(" · "),
        };
      } else if (action.proposedPatch?.addQty && action.proposedPatch.addItemName) {
        nextItems = [
          ...nextItems,
          {
            id: `amend-${Date.now()}`,
            name: action.proposedPatch.addItemName,
            qty: action.proposedPatch.addQty,
            unit: "phần",
            unitPrice: action.proposedPatch.addItemPrice ?? 10000,
            confidence: 1,
            note: "Thêm từ reply",
          },
        ];
      }
      const nextTotal = Math.round(nextItems.reduce((s, it) => s + it.qty * it.unitPrice, 0));
      const updated: Order = {
        ...target,
        items: nextItems,
        totalAmount: nextTotal,
        confidenceMin: Math.min(...nextItems.map((i) => i.confidence)),
        updatedAt: new Date().toISOString(),
      };
      handleOrderUpdated(updated);
      void fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: updated }),
      }).catch(() => {});
      setAutoSyncToast(`Đã cập nhật đơn ${target.orderCode} cho ${target.customerAlias}!`);
    }

    setTriageActions((prev) =>
      prev.map((t) => (t.id === action.id ? { ...t, status: "APPLIED" } : t))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismissTriageAction = useCallback((actionId: string) => {
    setTriageActions((prev) =>
      prev.map((t) => (t.id === actionId ? { ...t, status: "DISMISSED" } : t))
    );
  }, []);

  // Zero False-Negative Trap: cho phép chủ quán chuyển 1 bình luận trong ngăn Hỏi đáp thành đơn bằng 1 chạm
  const handleForceInquiryToOrder = useCallback(async (post: SocialPost, inquiry: InquiryItem) => {
    const batchId = socialBatchId(post);
    const batch: OrderBatch = {
      id: batchId,
      label: `${shortSourceName(post)} · ${postExcerpt(post.message, 28)}`,
      kind: "POST",
    };
    const { maskedText, tokenMap } = maskPIIBeforeAI(
      `${inquiry.author}: Đặt 1 phần (${inquiry.rawText})`
    );
    const res = await fetch("/api/parse-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gateType: "CONDO",
        mode: apiModeRef.current,
        merchantProfile: "AUTO",
        maskedText,
        postContent: post.message,
        confirmedMenu: post.detectedMenu,
        shopAliases: shopAliasesRef.current,
        batch,
        postId: batchId,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok && Array.isArray(data.orders) && data.orders.length > 0) {
      handleOrdersParsed(restoreOriginalComments(data.orders, tokenMap), batch);
      setInquiries((prev) => prev.filter((iq) => iq.id !== inquiry.id));
      setAutoSyncToast(`Đã chuyển bình luận của ${inquiry.author} thành đơn mới!`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Thêm / dán bình luận mới trực tiếp trên thẻ bài (Fanpage / Trang cá nhân / Nhóm) -> tự động bóc đơn nếu Auto đang bật
  const handleAddLivePostComments = useCallback(
    async (post: SocialPost, incoming: SocialComment[]) => {
      if (incoming.length === 0) return;
      const mergedMap = new Map<string, SocialComment>();
      for (const c of [...(post.comments ?? []), ...incoming]) mergedMap.set(c.id, c);
      const mergedComments = Array.from(mergedMap.values());
      const updatedPost: SocialPost = {
        ...post,
        comments: mergedComments,
        commentCount: Math.max(post.commentCount, mergedComments.length),
      };

      const isInLive = livePosts.some((p) => p.id === post.id);
      if (isInLive) {
        setLivePosts((prev) => {
          const next = prev.map((p) => (p.id === post.id ? updatedPost : p));
          try {
            window.localStorage.setItem(
              storageKey("livePosts", tenantScopeRef.current),
              JSON.stringify(next)
            );
          } catch {}
          return next;
        });
      } else {
        upsertSyncedPost(updatedPost);
      }

      const shouldAutoParse = autoSyncEnabled && post.autoSync !== false;
      if (shouldAutoParse) {
        await handleSyncLivePost(updatedPost);
      } else {
        setAutoSyncToast(
          `Đã thêm ${incoming.length} bình luận vào "${post.sourceName}" — bấm "Lên đơn" khi sẵn sàng.`
        );
      }
    },
    [livePosts, upsertSyncedPost, autoSyncEnabled, handleSyncLivePost]
  );

  // Bật / tắt tự động lên đơn cho từng bài riêng lẻ
  const handleTogglePostAutoSync = useCallback(
    (postId: string) => {
      let toggledPost: SocialPost | null = null;
      setLivePosts((prev) => {
        const next = prev.map((p) => {
          if (p.id !== postId) return p;
          const nextAuto = p.autoSync === false;
          toggledPost = { ...p, autoSync: nextAuto };
          return toggledPost;
        });
        try {
          window.localStorage.setItem(
            storageKey("livePosts", tenantScopeRef.current),
            JSON.stringify(next)
          );
        } catch {}
        return next;
      });
      setSyncedGroupPosts((prev) => {
        const next = prev.map((p) => {
          if (p.id !== postId) return p;
          const nextAuto = p.autoSync === false;
          toggledPost = { ...p, autoSync: nextAuto };
          return toggledPost;
        });
        try {
          window.localStorage.setItem(
            storageKey("groupPosts", tenantScopeRef.current),
            JSON.stringify(next)
          );
        } catch {}
        return next;
      });
      if (toggledPost && (toggledPost as SocialPost).autoSync !== false) {
        const candidate = toggledPost as SocialPost;
        const done = new Set(parsedCommentIdsRef.current[candidate.id] ?? []);
        const hasPending = (candidate.comments ?? []).some((c) => !done.has(c.id));
        if (hasPending) {
          void handleSyncLivePost(candidate);
        }
      }
    },
    [handleSyncLivePost]
  );

  // Danh sách bài Facebook LIVE đang theo dõi (Fanpage & Trang cá nhân qua Graph API, tối đa 10 bài gần nhất)
  const selectWatchTargets = useCallback(
    (posts: SocialPost[]) => {
      const eligible = posts.filter((p) => p.autoSync !== false && p.commentCount > 0);
      if (eligible.length === 0) return [];
      const prioritized = eligible.filter(
        (p) =>
          looksLikeSellingPost(p) ||
          (parsedCommentIdsRef.current[p.id]?.length ?? 0) > 0 ||
          visibleOrders.some((o) => o.batchId === socialBatchId(p))
      );
      return (prioritized.length > 0 ? prioritized : eligible).slice(0, 10);
    },
    [visibleOrders]
  );

  const watchedLivePosts = useMemo(
    () => (hasLiveFanpage ? selectWatchTargets(livePosts) : []),
    [hasLiveFanpage, livePosts, selectWatchTargets]
  );

  // Luồng đồng bộ REAL-TIME thống nhất duy nhất (chỉ chạy Graph API khi đã nối Facebook Fanpage LIVE)
  const runLiveRealtimeSync = useCallback(async () => {
    if (!hasLiveFanpage || autoSyncRunningRef.current) return;
    autoSyncRunningRef.current = true;
    setAutoSyncing(true);
    let addedFromComments = 0;
    let addedFromServer = 0;
    try {
      const res = await fetch("/api/social/facebook?action=posts&mode=live", {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.status === 401) {
        setLiveSyncWarning({
          warning: data.error || "Phiên đăng nhập Facebook đã hết hạn, vui lòng đăng nhập lại.",
          missingPermissions: [],
          expired: true,
        });
        setAutoSyncEnabled(false);
        return;
      }

      if (res.ok && Array.isArray(data.posts)) {
        const missingPerms: string[] = Array.isArray(data.missingPermissions)
          ? data.missingPermissions
          : [];
        if (data.warning || missingPerms.length > 0) {
          setLiveSyncWarning({
            warning:
              typeof data.warning === "string"
                ? data.warning
                : "Tài khoản Facebook còn thiếu quyền đọc bài viết/bình luận Fanpage.",
            missingPermissions: missingPerms,
          });
        } else {
          setLiveSyncWarning(null);
        }

        const posts = data.posts as SocialPost[];
        handlePostsLoaded(posts, data.pages ?? []);

        const targets = selectWatchTargets(posts);
        for (const post of targets) {
          try {
            const result = await runPostImport(post, () => {});
            addedFromComments += result.orders;
          } catch {
            // Bỏ qua lỗi lẻ của từng bài để không làm gián đoạn chu kỳ đồng bộ
          }
        }
      }

      // Đồng thời kiểm tra đơn mới từ Meta Feed Webhook và cập nhật thanh toán từ Bank Webhook trên server
      try {
        const orderRes = await fetch("/api/orders?gate=CONDO&mode=live", { cache: "no-store" });
        const orderData = await orderRes.json();
        if (orderRes.ok && Array.isArray(orderData.orders) && orderData.orders.length > 0) {
          const serverLive = withDeliveryContacts(
            (orderData.orders as Order[]).filter((o) => o.batchId !== "demo")
          );
          setCondoOrders((prev) => {
            const byId = new Map(prev.map((o) => [o.id, o]));
            let changed = false;
            for (const ord of serverLive) {
              const existing = byId.get(ord.id);
              if (!existing) {
                byId.set(ord.id, ord);
                addedFromServer += 1;
                changed = true;
              } else {
                const serverNewer =
                  new Date(ord.updatedAt).getTime() > new Date(existing.updatedAt).getTime();
                if (
                  ord.paidAmount > existing.paidAmount ||
                  (ord.status !== existing.status && serverNewer)
                ) {
                  byId.set(ord.id, {
                    ...existing,
                    status: ord.status,
                    paidAmount: Math.max(existing.paidAmount, ord.paidAmount),
                    paymentMethod: ord.paymentMethod ?? existing.paymentMethod,
                    updatedAt: ord.updatedAt,
                  });
                  changed = true;
                }
              }
            }
            return changed ? Array.from(byId.values()) : prev;
          });
        }
        if (
          orderRes.ok &&
          Array.isArray(orderData.unmatchedTransactions) &&
          orderData.unmatchedTransactions.length > 0
        ) {
          setUnmatchedTransactions(orderData.unmatchedTransactions);
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }

      setLastSyncedAt(
        new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      const totalAdded = addedFromComments + addedFromServer;
      if (totalAdded > 0) {
        setAutoSyncToast(
          `Ting! Vừa tự động lên thêm ${totalAdded} đơn mới từ Facebook Fanpage!`
        );
      }
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    } finally {
      autoSyncRunningRef.current = false;
      setAutoSyncing(false);
    }
  }, [hasLiveFanpage, handlePostsLoaded, selectWatchTargets, runPostImport]);

  const runLiveRealtimeSyncRef = useRef(runLiveRealtimeSync);
  useEffect(() => {
    runLiveRealtimeSyncRef.current = runLiveRealtimeSync;
  }, [runLiveRealtimeSync]);

  // Đăng nhập chủ quán (3 giây): vào thẳng bảng đơn riêng của quán ngay lập tức, không ép qua bước trung gian
  const handleLoggedIn = useCallback(
    (user: MomoUser) => {
      updateSession({ momoUser: user, connections: [] });
      setConnectNotice(null);
      setFlowStep(null);
      setActiveTab("CONDO");
      setAutoSyncToast(`Đã vào "${user.shopName}" — sẵn sàng nhận đơn!`);
    },
    [updateSession]
  );

  const handleTryDemo = useCallback(() => {
    setConnectNotice(null);
    updateSession(null);
    setFlowStep(null);
    setActiveTab("MAP");
    fetch("/api/auth/facebook/logout", { method: "POST" }).catch(() => {});
  }, [updateSession]);

  // Nhận dữ liệu chia sẻ 1 chạm từ Mobile PWA Share Target (/import -> /?shared=1)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const raw = window.sessionStorage.getItem("tinting_pending_share_v1");
      if (!raw) return;
      window.sessionStorage.removeItem("tinting_pending_share_v1");
      const parsed = JSON.parse(raw) as { url?: string; text?: string; title?: string };
      const sharedUrl =
        parsed.url ||
        (parsed.text?.match(/https?:\/\/(?:www\.|m\.)?(?:facebook\.com|fb\.watch|fb\.com)\S+/i)?.[0] ?? "");
      const sharedText = parsed.text || parsed.title || "";
      const detectedType: PostSourceType = /\/groups\//i.test(sharedUrl)
        ? "GROUP"
        : /\/profile\.php|story_fbid=/i.test(sharedUrl)
          ? "PROFILE"
          : "PAGE";
      setActiveTab("COMMUNITY");
      setImportModal({
        open: true,
        sourceType: detectedType,
        initialUrl: sharedUrl || undefined,
        initialText: sharedText && sharedText !== sharedUrl ? sharedText : undefined,
      });
      if (window.location.search.includes("shared=1")) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    } catch {}
  }, [hydrated]);

  // Tự động ẩn toast thông báo đồng bộ real-time sau 6 giây
  useEffect(() => {
    if (!autoSyncToast) return;
    const t = window.setTimeout(() => setAutoSyncToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [autoSyncToast]);

  // Tự động đăng ký Meta Page Feed Webhook 1 lần khi phiên Facebook LIVE kết nối
  useEffect(() => {
    if (!hydrated || !hasLiveFanpage) return;
    const fbId = facebookConnection?.accountId || "live";
    if (webhookSubscribedRef.current === fbId) return;
    webhookSubscribedRef.current = fbId;
    fetch("/api/social/facebook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "subscribe_webhooks" }),
    }).catch(() => {});
  }, [hydrated, hasLiveFanpage, facebookConnection?.accountId]);

  // Chu kỳ đồng bộ REAL-TIME duy nhất mỗi 20 giây khi có kết nối Facebook LIVE (Fanpage + Trang cá nhân)
  useEffect(() => {
    if (!hydrated || !autoSyncEnabled || !hasLiveFanpage || flowStep) return;
    void runLiveRealtimeSyncRef.current();
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      void runLiveRealtimeSyncRef.current();
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [hydrated, autoSyncEnabled, hasLiveFanpage, flowStep]);

  // Cầu nối Tin Ting Chrome Extension v2.0: nhận bài đăng & bình luận Group Facebook real-time trực tiếp vào tab này
  useEffect(() => {
    if (!hydrated) return;

    const existingExt = document.documentElement.dataset.tintingExtension;
    if (existingExt) setExtensionVersion(existingExt);
    window.postMessage({ type: "TINTING_EXTENSION_PING" }, window.location.origin);

    const handleExtensionMessage = async (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const msg = event.data as
        | {
            type?: string;
            version?: string;
            requestId?: string;
            payload?: {
              sourceType?: "GROUP" | "PAGE" | "PROFILE";
              sourceName?: string;
              postId?: string;
              postUrl?: string;
              postContent?: string;
              comments?: SocialComment[];
              totalVisibleComments?: number;
              forceAll?: boolean;
            };
          }
        | undefined;

      if (!msg?.type) return;

      if (msg.type === "TINTING_EXTENSION_READY" && msg.version) {
        setExtensionVersion(msg.version);
        return;
      }

      if (msg.type !== "TINTING_EXTENSION_SYNC" || !msg.payload || !msg.requestId) return;

      const reply = (result: Record<string, unknown>) => {
        window.postMessage(
          {
            type: "TINTING_EXTENSION_SYNC_RESULT",
            requestId: msg.requestId,
            result,
          },
          window.location.origin
        );
      };

      try {
        const p = msg.payload;
        const postId = String(p.postId || `group-${Date.now()}`);
        const sourceType = p.sourceType || "GROUP";
        const sourceName = String(p.sourceName || "Group Facebook").trim();
        const postContent = String(p.postContent || "").trim();
        const incomingComments = Array.isArray(p.comments) ? p.comments : [];
        const nowIso = new Date().toISOString();

        const groupSocialPost: SocialPost = {
          id: postId,
          platform: "FACEBOOK",
          sourceType,
          sourceName,
          sourceDetail: "Đồng bộ qua Tin Ting Extension",
          message: postContent || `Bài bán hàng từ ${sourceName}`,
          createdAt: nowIso,
          permalink: p.postUrl,
          commentCount: Math.max(Number(p.totalVisibleComments || 0), incomingComments.length),
          reactionCount: 0,
          importedVia: "EXTENSION",
          autoSync: true,
          comments: incomingComments,
        };

        // Luôn đăng ký bài viết vào Tab Bài viết ngay cả khi bài mới đăng chưa có bình luận nào (0 comment)
        upsertSyncedPost(groupSocialPost);

        const done = new Set(p.forceAll ? [] : parsedCommentIdsRef.current[postId] ?? []);
        const fresh = incomingComments.filter((c) => c?.text && !done.has(c.id));

        if (fresh.length === 0) {
          if (postContent) {
            setAutoSyncToast(
              `Đã import bài ${sourceType === "GROUP" ? "Nhóm" : sourceType === "PROFILE" ? "Trang cá nhân" : "Fanpage"} "${sourceName}" — đang chờ bình luận mới!`
            );
          }
          reply({
            ok: true,
            postImported: true,
            createdOrders: 0,
            newComments: 0,
            skippedDuplicates: 0,
            menuCount: 0,
            maskedPhones: 0,
            maskedRooms: 0,
          });
          return;
        }

        const rawLines = fresh
          .map((c) => (c.author ? `${c.author}: ${c.text}` : c.text))
          .join("\n");
        const { maskedText, tokenMap, phoneCount, roomCount } = maskPIIBeforeAI(rawLines);
        const batchId = `social-${postId}`;
        const batch: OrderBatch = {
          id: batchId,
          label: `${sourceName} · ${postExcerpt(postContent || sourceName, 26)}`,
          kind: "POST",
        };

        const res = await fetch("/api/parse-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gateType: "CONDO",
            mode: apiModeRef.current,
            merchantProfile: "AUTO",
            maskedText,
            commentsMeta: fresh.map((c) => ({
              id: c.id,
              author: c.author,
              text: maskPIIBeforeAI(c.text).maskedText,
              createdAt: c.createdAt,
              parentCommentId: c.parentCommentId,
              isPostAuthor: c.isPostAuthor,
              editHash: c.editHash,
            })),
            postContent: postContent || undefined,
            shopAliases: shopAliasesRef.current,
            existingOrders: condoOrdersRef.current.slice(0, 80),
            batch,
            postId: batchId,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !Array.isArray(data.orders)) {
          throw new Error(data.error || "AI chưa phân tích được đơn từ bài Group.");
        }
        if (Array.isArray(data.triageActions) && data.triageActions.length > 0) {
          const incomingTriage = data.triageActions as TriageAction[];
          setTriageActions((prev) => {
            const byId = new Map(prev.map((t) => [t.id, t]));
            for (const t of incomingTriage) if (!byId.has(t.id)) byId.set(t.id, t);
            return Array.from(byId.values()).slice(-30);
          });
        }
        if (Array.isArray(data.inquiries) && data.inquiries.length > 0) {
          const incomingInq = data.inquiries as InquiryItem[];
          setInquiries((prev) => {
            const byId = new Map(prev.map((iq) => [iq.id, iq]));
            for (const iq of incomingInq) byId.set(iq.id, iq);
            return Array.from(byId.values()).slice(-50);
          });
        }

        const orders: Order[] = restoreOriginalComments(data.orders as Order[], tokenMap);
        if (orders.length > 0) {
          handleOrdersParsed(orders, batch);
          // Tự động đưa người dùng vào màn hình chính nếu đang ở màn hình đăng nhập/kết nối
          setFlowStep(null);
        }

        rememberBatchSource({
          batchId,
          platform: "FACEBOOK",
          sourceType,
          sourceName,
          title: (postContent || sourceName).split("\n")[0],
          postedAt: nowIso,
          commentCount: Math.max(Number(p.totalVisibleComments || 0), fresh.length),
          permalink: p.postUrl,
        });

        parsedCommentIdsRef.current = {
          ...parsedCommentIdsRef.current,
          [postId]: Array.from(
            new Set([...(parsedCommentIdsRef.current[postId] ?? []), ...fresh.map((c) => c.id)])
          ),
        };
        setParsedCommentIds((prev) => ({
          ...prev,
          [postId]: Array.from(new Set([...(prev[postId] ?? []), ...fresh.map((c) => c.id)])),
        }));

        setLastSyncedAt(
          new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );

        const sourceLabel =
          sourceType === "GROUP"
            ? "Nhóm Facebook"
            : sourceType === "PROFILE"
              ? "Trang cá nhân"
              : "Fanpage";

        if (orders.length > 0) {
          setAutoSyncToast(
            `Ting! Vừa nhận +${orders.length} đơn mới từ ${sourceLabel} "${sourceName}" & ghim lên Bản đồ 3D!`
          );
        } else {
          setAutoSyncToast(
            `Đã quét ${fresh.length} bình luận từ ${sourceLabel} "${sourceName}" (chưa thấy bình luận đặt món mới).`
          );
        }

        reply({
          ok: true,
          createdOrders: orders.length,
          newComments: fresh.length,
          skippedDuplicates: Number(data.skippedDuplicates ?? 0),
          menuCount: Array.isArray(data.postContext?.menu) ? data.postContext.menu.length : 0,
          maskedPhones: phoneCount,
          maskedRooms: roomCount,
        });
      } catch (err) {
        reply({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    };

    window.addEventListener("message", handleExtensionMessage);
    return () => window.removeEventListener("message", handleExtensionMessage);
    // handleOrdersParsed chỉ dùng setState ổn định
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, rememberBatchSource]);

  // Quay về dữ liệu demo ban đầu (chỉ dùng cho chế độ Demo)
  const handleResetDemo = async () => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_demo", mode: "demo" }),
    });
    const data = await res.json();
    if (!data.ok) return;
    setCondoOrders(withDeliveryContacts(data.orders ?? INITIAL_DEMO_CONDO_ORDERS));
    if (Array.isArray(data.flags)) setCustomerFlags(data.flags);
    setUnmatchedTransactions([]);
    setParsedCommentIds({});
    setBatchSources({});
    setSyncedGroupPosts([]);
    setActiveBatchId(ALL_BATCHES);
    try {
      window.localStorage.removeItem(storageKey("batchSources", "demo"));
      window.localStorage.removeItem(storageKey("parsedComments", "demo"));
      window.localStorage.removeItem(storageKey("groupPosts", "demo"));
    } catch {}
  };

  const handleLogout = async () => {
    await Promise.all([
      fetch("/api/auth/facebook/logout", { method: "POST" }).catch(() => {}),
      fetch("/api/auth/shop", { method: "DELETE" }).catch(() => {}),
    ]);
    updateSession(null);
    setOrdersHydratedScope(null);
    setCondoOrders([]);
    setCustomerFlags([]);
    setUnmatchedTransactions([]);
    setLivePosts([]);
    setSyncedGroupPosts([]);
    setBatchSources({});
    setParsedCommentIds({});
    setKitchenLocation(null);
    setKitchenModal({ open: false, firstTime: false });
    setConnectNotice(null);
    setLiveSyncWarning(null);
    setAutoSyncToast(null);
    setActiveTab("CONDO");
    setFlowStep("LOGIN");
  };

  const postOrderCounts: Record<string, number> = {};
  const liveOrderCounts: Record<string, number> = {};
  for (const o of visibleOrders) {
    if (o.batchId?.startsWith("post-")) {
      const postId = o.batchId.slice(5);
      postOrderCounts[postId] = (postOrderCounts[postId] ?? 0) + 1;
    } else if (o.batchId?.startsWith("social-")) {
      const postId = o.batchId.slice(7);
      liveOrderCounts[postId] = (liveOrderCounts[postId] ?? 0) + 1;
    }
  }

  const unpaidAlertCount = visibleOrders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  ).length;

  if (!hydrated) {
    return <div className="min-h-screen bg-[#FBF7F9]" />;
  }

  const groupGuideModal = (
    <>
      <GroupSyncGuideModal
        open={groupGuideOpen}
        onClose={() => setGroupGuideOpen(false)}
        extensionVersion={extensionVersion}
        onUsePasteFallback={() => {
          setFlowStep(null);
          setActiveTab("CONDO");
          setOpenPasteSignal((n) => n + 1);
        }}
      />
      <ImportPostModal
        open={importModal.open}
        defaultSourceType={importModal.sourceType}
        defaultShopName={session?.momoUser.shopName || ""}
        initialUrl={importModal.initialUrl}
        initialText={importModal.initialText}
        extensionVersion={extensionVersion}
        onClose={() => setImportModal((prev) => ({ ...prev, open: false, initialUrl: undefined, initialText: undefined }))}
        onOpenGroupGuide={() => setGroupGuideOpen(true)}
        onSubmitPost={handleManualPostImported}
      />
    </>
  );

  if (flowStep) {
    const skip = (
      <button
        type="button"
        onClick={() => {
          if (flowStep === "LOGIN") handleTryDemo();
          else setFlowStep(null);
        }}
        className="text-xs font-bold text-[#6B7280] hover:text-[#A50064] cursor-pointer"
      >
        {flowStep === "LOGIN" ? "Xem nhanh bản demo →" : "Vào bảng đơn hàng →"}
      </button>
    );
    return (
      <>
        <OnboardingLayout step={flowStep} aside={flowStep === "PROCESS" ? undefined : skip}>
          {flowStep === "LOGIN" && (
            <LoginStep
              liveAvailable={liveFacebook}
              notice={connectNotice}
              extensionVersion={extensionVersion}
              onLoggedIn={handleLoggedIn}
              onTryDemo={handleTryDemo}
              onOpenGroupGuide={() => setGroupGuideOpen(true)}
            />
          )}
          {flowStep === "CONNECT" && (
            <ConnectStep
              connections={session?.connections ?? []}
              liveAvailable={liveFacebook}
              isLiveMode={isLiveMode}
              notice={connectNotice}
              extensionVersion={extensionVersion}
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
              onOpenGroupGuide={() => setGroupGuideOpen(true)}
            />
          )}
          {flowStep === "IMPORT" && (
            <ImportStep
              connection={facebookConnection ?? null}
              imported={importedPosts}
              syncedGroupPosts={syncedGroupPosts}
              onPostsLoaded={handlePostsLoaded}
              onGoToWorkspace={() => setFlowStep(null)}
              onOpenGroupGuide={() => setGroupGuideOpen(true)}
              onOpenImportModal={(src) =>
                setImportModal({ open: true, sourceType: src ?? "PROFILE" })
              }
              onOpenPasteOrder={() => {
                setFlowStep(null);
                setActiveTab("CONDO");
                setOpenPasteSignal((n) => n + 1);
              }}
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
        {groupGuideModal}
      </>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Nền ảnh Cầu Ba Son làm mờ dịu kiểu khí quyển đồng bộ với màn Đăng nhập */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/login-bg.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover opacity-50 blur-[22px] brightness-105 saturate-[1.12]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(155deg, rgba(255,245,250,0.66) 0%, rgba(255,250,248,0.62) 48%, rgba(255,255,255,0.80) 100%)",
          }}
        />
      </div>

      <ScrollProgress />

      {/* Crisp White Top Navigation Bar with Modern Segmented Pill Tabs */}
      <nav className="sticky top-0 z-40 border-b border-[#F1E4EB] bg-white/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab("MAP")}
            className="cursor-pointer transition hover:opacity-90"
          >
            <TinTingLogo variant="badge" size="md" showWordmark />
          </button>

          {/* Segmented Pill Center Tabs */}
          <div className="hidden items-center gap-1 rounded-full border border-[#F1E4EB] bg-[#F6EEF2] p-1.5 md:flex">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold lg:px-5 transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#A50064] shadow-[0_1px_3px_rgba(31,10,22,0.12)]"
                      : "text-[#5B4352] hover:text-[#1F0A16]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === "MAP" && visibleOrders.length > 0 && (
                    <span
                      className={`rounded-full min-w-5 px-1.5 py-0.5 text-[11px] leading-none font-extrabold ${
                        active ? "bg-[#A50064] text-white" : "bg-[#EADBE3] text-[#5B4352]"
                      }`}
                    >
                      {visibleOrders.length}
                    </span>
                  )}
                  {tab.id === "CONDO" && unpaidAlertCount > 0 && (
                    <span className="rounded-full bg-[#BE123C] min-w-5 px-1.5 py-0.5 text-[11px] leading-none font-extrabold text-white">
                      {unpaidAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Tài khoản + Trạng thái (Trợ lý Tin Ting nổi ở giữa mép dưới) */}
          <div className="flex items-center gap-2">
            {/* Điện thoại: "Khách mua" nằm trên header vì thanh tab dưới đáy dành cho việc của người bán */}
            <button
              type="button"
              onClick={() => setActiveTab("CUSTOMER")}
              aria-label="Góc Khách mua"
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition md:hidden cursor-pointer ${
                activeTab === "CUSTOMER"
                  ? "border-[#A50064] bg-[#A50064] text-white"
                  : "border-[#EADBE3] bg-white text-[#5B4352]"
              }`}
            >
              <QrCode className="h-4 w-4" />
            </button>
            <AccountMenu
              session={session}
              extensionVersion={extensionVersion}
              onImportPosts={() => setFlowStep(isLiveMode ? "IMPORT" : "CONNECT")}
              onManageConnections={() => setFlowStep(session ? "CONNECT" : "LOGIN")}
              onOpenGroupGuide={() => setGroupGuideOpen(true)}
              onLogin={() => setFlowStep("LOGIN")}
              onLogout={handleLogout}
            />
            <span
              className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold ${
                bankConfig.connected || realtimeLive
                  ? "bg-[#D1FAE5] border-emerald-200 text-[#065F46]"
                  : hasLiveFanpage
                    ? "bg-blue-50 border-blue-200 text-blue-800"
                    : isLiveMode
                      ? "bg-[#D1FAE5] border-emerald-200 text-[#065F46]"
                      : "bg-[#FDF2F8] border-[#F1E4EB] text-[#A50064]"
              }`}
            >
              <Radio
                className={`h-4 w-4 ${
                  bankConfig.connected || realtimeLive
                    ? "text-[#059669] animate-pulse"
                    : hasLiveFanpage
                      ? "text-[#1877F2] animate-pulse"
                      : isLiveMode
                        ? "text-[#059669]"
                        : "text-[#A50064]"
                }`}
              />
              <span className="hidden sm:inline">
                {bankConfig.connected || realtimeLive
                  ? "Báo tiền tự động"
                  : hasLiveFanpage
                    ? "Fanpage LIVE"
                    : isLiveMode
                      ? "LIVE"
                      : "Bản Demo"}
              </span>
            </span>
          </div>
        </div>

      </nav>

      {/* Clean Main Workspace — tab Bản đồ rộng vừa phải (1440px), thoáng cân đối 2 bên */}
      <main
        id="main"
        className={`mx-auto w-full flex-1 ${
          activeTab === "MAP"
            ? "max-w-[1440px] px-4 pt-4 pb-24 sm:px-6 md:pb-8"
            : "max-w-7xl px-4 pt-5 pb-28 md:pb-10"
        }`}
      >
        {hasLiveFanpage && liveSyncWarning && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="font-bold">{liveSyncWarning.warning}</div>
                {liveSyncWarning.missingPermissions.length > 0 && (
                  <div className="mt-0.5 text-[11px] text-amber-900">
                    Quyền còn thiếu:{" "}
                    <span className="font-mono font-bold">
                      {liveSyncWarning.missingPermissions.join(", ")}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={
                  liveSyncWarning.expired
                    ? "/api/auth/facebook/start"
                    : "/api/auth/facebook/start?rerequest=1"
                }
                className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
              >
                {liveSyncWarning.expired ? "Đăng nhập lại Facebook" : "Cấp lại quyền Fanpage"}
              </a>
              <button
                type="button"
                onClick={() => setLiveSyncWarning(null)}
                className="text-amber-800 font-semibold hover:underline cursor-pointer"
              >
                Ẩn
              </button>
            </div>
          </div>
        )}

        {autoSyncToast && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 shadow-xs">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              {autoSyncToast}
            </span>
            <button
              type="button"
              onClick={() => setAutoSyncToast(null)}
              className="text-emerald-700 hover:underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {activeTab === "MAP" && (
          <DeliveryMapView
            orders={visibleOrders}
            bankConfig={bankConfig}
            isLiveMode={isLiveMode}
            hasLiveFanpage={hasLiveFanpage}
            shopName={session?.momoUser.shopName}
            kitchen={
              kitchenLocation
                ? { ...kitchenLocation, name: session?.momoUser.shopName || kitchenLocation.name }
                : null
            }
            onChangeKitchenLocation={() => setKitchenModal({ open: true, firstTime: false })}
            onOrderUpdated={handleOrderUpdated}
            onOpenKitchenTab={() => setActiveTab("CONDO")}
            onImportFromFacebook={() =>
              setFlowStep(isLiveMode ? "IMPORT" : "CONNECT")
            }
            onOpenGroupGuide={() => setGroupGuideOpen(true)}
            onOpenPasteOrder={() => {
              setActiveTab("CONDO");
              setOpenPasteSignal((n) => n + 1);
            }}
          />
        )}

        {activeTab === "CONDO" && (
          <CondoGateView
            orders={visibleOrders}
            isLiveMode={isLiveMode}
            hasLiveFanpage={hasLiveFanpage}
            onImportFromFacebook={() =>
              setFlowStep(isLiveMode ? "IMPORT" : "CONNECT")
            }
            liveAutoSync={autoSyncEnabled}
            onToggleLiveAutoSync={() => setAutoSyncEnabled((v) => !v)}
            onSyncLiveNow={runLiveRealtimeSync}
            watchedPostCount={watchedLivePosts.length}
            liveSyncing={autoSyncing}
            lastSyncedAt={lastSyncedAt}
            extensionVersion={extensionVersion}
            onOpenGroupGuide={() => setGroupGuideOpen(true)}
            openPasteSignal={openPasteSignal}
            unmatchedTransactions={unmatchedTransactions}
            bankConfig={bankConfig}
            onBankConfigChange={(next) => {
              setBankConfig(next);
              try {
                window.localStorage.setItem(
                  storageKey("bankConfig", tenantStorageScope),
                  JSON.stringify(next)
                );
              } catch {}
            }}
            onUnmatchedAdded={(tx) => setUnmatchedTransactions((prev) => [tx, ...prev])}
            onUnmatchedAssigned={(txId, updatedOrder) => {
              setUnmatchedTransactions((prev) => prev.filter((t) => t.id !== txId));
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
            isLiveMode={isLiveMode}
            hasLiveFanpage={hasLiveFanpage}
            autoSyncEnabled={autoSyncEnabled}
            autoSyncing={autoSyncing}
            lastSyncedAt={lastSyncedAt}
            onToggleAutoSync={() => setAutoSyncEnabled((v) => !v)}
            livePosts={livePosts}
            syncedGroupPosts={syncedGroupPosts}
            liveOrderCounts={liveOrderCounts}
            extensionVersion={extensionVersion}
            onOpenGroupGuide={() => setGroupGuideOpen(true)}
            onOpenImportModal={(src) =>
              setImportModal({ open: true, sourceType: src ?? "PROFILE" })
            }
            onOpenPasteOrder={() => {
              setActiveTab("CONDO");
              setOpenPasteSignal((n) => n + 1);
            }}
            onImportLivePosts={() =>
              setFlowStep(facebookConnection ? "IMPORT" : "CONNECT")
            }
            onRefreshLivePosts={handleRefreshLivePosts}
            onSyncLivePost={handleSyncLivePost}
            onAddLivePostComments={handleAddLivePostComments}
            onTogglePostAutoSync={handleTogglePostAutoSync}
            triageActions={triageActions}
            onApplyTriageAction={handleApplyTriageAction}
            onDismissTriageAction={handleDismissTriageAction}
            inquiries={inquiries}
            onForceInquiryToOrder={handleForceInquiryToOrder}
            onOpenLivePostOrders={(post) => {
              setActiveBatchId(socialBatchId(post));
              setActiveTab("CONDO");
            }}
            orderCounts={postOrderCounts}
            parsedCommentIds={parsedCommentIds}
            onOpenPostOrders={handleOpenPostOrders}
            onSendPostToKitchen={handleSendPostToKitchen}
          />
        )}

        {activeTab === "CUSTOMER" && (
          <CustomerPayView
            orders={visibleOrders}
            isLiveMode={isLiveMode}
            shopName={session?.momoUser.shopName}
            bankConfig={bankConfig}
            onOrderUpdated={handleOrderUpdated}
          />
        )}

        {activeTab === "ANALYTICS" && (
          <AnalyticsView
            orders={visibleOrders}
            isLiveMode={isLiveMode}
            customerFlags={customerFlags}
            batchSources={batchSources}
            onOpenBatch={(batchId) => {
              setActiveBatchId(batchId);
              setActiveTab("CONDO");
            }}
            onImportPosts={() =>
              setFlowStep(session ? (isLiveMode ? "IMPORT" : "CONNECT") : "LOGIN")
            }
          />
        )}
      </main>

      {/* Minimal Clean Footer */}
      <footer className="mt-auto border-t border-[#F1E4EB] bg-white/80 pb-24 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[#6B7280]">
          <div className="flex items-center gap-2 font-semibold text-[#1A0512]">
            <TinTingLogo variant="badge" size="sm" showWordmark={false} />
            <span>Tin Ting</span>
            <span className="font-normal text-[#9CA3AF]">· Đội Frozen III</span>
          </div>

          <div className="flex items-center gap-4 font-medium">
            <a href="/privacy" className="hover:text-[#A50064]">
              Quyền riêng tư
            </a>
            <a href="/terms" className="hover:text-[#A50064]">
              Điều khoản
            </a>
            <a href="/data-deletion" className="hover:text-[#A50064]">
              Xóa dữ liệu
            </a>
          </div>
        </div>
      </footer>
      {groupGuideModal}

      {/* Điện thoại: thanh tab dưới đáy, nút "+" ở giữa để thêm đơn bằng một chạm */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5 pb-2">
          {[TABS[0], TABS[1], null, TABS[2], TABS[3]].map((tab) => {
            if (!tab) {
              return (
                <div key="add" className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("CONDO");
                      setOpenPasteSignal((n) => n + 1);
                    }}
                    aria-label="Thêm đơn"
                    className="-mt-6 flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A50064] to-[#E1147B] text-white shadow-lg shadow-pink-900/30 ring-4 ring-white transition active:scale-95">
                      <Plus className="h-6 w-6" strokeWidth={2.5} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#A50064]">Thêm đơn</span>
                  </button>
                </div>
              );
            }
            const active = activeTab === tab.id;
            const badge =
              tab.id === "CONDO" && unpaidAlertCount > 0
                ? unpaidAlertCount
                : tab.id === "MAP" && visibleOrders.length > 0
                  ? visibleOrders.length
                  : 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                  active ? "text-[#A50064]" : "text-[#6B7280]"
                }`}
              >
                <span
                  className={`relative flex h-8 w-12 items-center justify-center rounded-full transition [&_svg]:h-5 [&_svg]:w-5 ${
                    active ? "bg-pink-50" : ""
                  }`}
                >
                  {tab.icon}
                  {badge > 0 && (
                    <span
                      className={`absolute -top-0.5 right-1 min-w-[16px] rounded-full px-1 text-center text-[9.5px] font-bold leading-4 text-white ${
                        tab.id === "CONDO" ? "bg-[#E11D48]" : "bg-[#A50064]"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </span>
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </nav>

      <PaymentToastPill
        notifications={paymentNotifications}
        onDismiss={dismissPaymentNotification}
      />

      <AssistantPanel
        orders={visibleOrders}
        customerFlags={customerFlags}
        shopName={
          session?.momoUser.shopName || (isLiveMode ? "Quán của bạn" : "Cơm Tấm Sườn Nướng Cô Lan")
        }
        isDemo={!isLiveMode}
        apiMode={apiMode}
        fallbackTransactions={unmatchedTransactions}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
      />
      <KitchenLocationModal
        open={kitchenModal.open}
        firstTime={kitchenModal.firstTime}
        shopName={session?.momoUser.shopName || "Quán của bạn"}
        initial={kitchenLocation}
        onSave={handleSaveKitchenLocation}
        onClose={() => setKitchenModal({ open: false, firstTime: false })}
      />
    </div>
  );
}
