"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Facebook,
  FileText,
  Heart,
  HelpCircle,
  Loader2,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  Send,
  ShoppingBag,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { PostSourceType, SocialComment, SocialPost } from "@/features/connect/types";
import type { InquiryItem, TriageAction } from "@/types/khop";
import { looksLikeSellingPost, relativeTime } from "@/features/connect/utils";
import { parseCommentLines } from "@/features/connect/ImportPostModal";
import { CreatePostForm } from "./CreatePostForm";
import { FoodPostCard } from "./FoodPostCard";
import { INITIAL_COMMUNITY_POSTS, type FoodPost } from "./types";

interface CommunityFeedViewProps {
  orderCounts: Record<string, number>;
  parsedCommentIds: Record<string, string[]>;
  onOpenPostOrders: (post: FoodPost) => void;
  onSendPostToKitchen: (post: FoodPost, options?: { stayOnTab?: boolean }) => Promise<void> | void;
  /** Bật tự động đồng bộ bài viết & bình luận real-time */
  autoSyncEnabled?: boolean;
  autoSyncing?: boolean;
  lastSyncedAt?: string | null;
  onToggleAutoSync?: () => void;
  /** Chế độ LIVE (tài khoản thật: Chủ quán Tin Ting hoặc Fanpage/Cá nhân Facebook) */
  isLiveMode?: boolean;
  /** true khi đã kết nối Facebook OAuth thật */
  hasLiveFanpage?: boolean;
  livePosts?: SocialPost[];
  /** Các bài viết đã import (Fanpage, Trang cá nhân, Nhóm Facebook) qua Extension hoặc Nhập trực tiếp */
  syncedGroupPosts?: SocialPost[];
  liveOrderCounts?: Record<string, number>;
  extensionVersion?: string | null;
  onOpenGroupGuide?: () => void;
  onOpenPasteOrder?: () => void;
  onOpenImportModal?: (sourceType?: PostSourceType) => void;
  onImportLivePosts?: () => void;
  onRefreshLivePosts?: () => Promise<void>;
  onSyncLivePost?: (post: SocialPost) => Promise<void>;
  onAddLivePostComments?: (post: SocialPost, comments: SocialComment[]) => Promise<void>;
  onTogglePostAutoSync?: (postId: string) => void;
  onOpenLivePostOrders?: (post: SocialPost) => void;
  /** Thẻ 🟡 Cần chủ quán gật đầu 1 chạm (đổi món, hủy đơn, đặt như cũ, báo CK, hết món) */
  triageActions?: TriageAction[];
  onApplyTriageAction?: (action: TriageAction) => Promise<void> | void;
  onDismissTriageAction?: (actionId: string) => void;
  /** Ngăn ⚪ Hỏi đáp khách cần trả lời (không tạo đơn rác, có gợi ý trả lời + nút vẫn lên đơn) */
  inquiries?: InquiryItem[];
  onForceInquiryToOrder?: (post: SocialPost, inquiry: InquiryItem) => Promise<void> | void;
}

const SOURCE_META: Record<
  PostSourceType,
  { label: string; icon: React.ReactNode; badgeClass: string; borderClass: string }
> = {
  PAGE: {
    label: "Fanpage",
    icon: <FileText className="h-3.5 w-3.5 text-[#1877F2]" />,
    badgeClass: "bg-blue-50 text-[#1877F2] border-blue-200",
    borderClass: "border-slate-200/90 hover:border-blue-200",
  },
  PROFILE: {
    label: "Trang cá nhân",
    icon: <User className="h-3.5 w-3.5 text-[#0284C7]" />,
    badgeClass: "bg-sky-50 text-[#0369A1] border-sky-200",
    borderClass: "border-sky-200/80 hover:border-sky-300",
  },
  GROUP: {
    label: "Nhóm Facebook",
    icon: <Users className="h-3.5 w-3.5 text-[#7E22CE]" />,
    badgeClass: "bg-purple-50 text-[#7E22CE] border-purple-200",
    borderClass: "border-purple-200/90 hover:border-[#A50064]/50",
  },
};

export function CommunityFeedView({
  orderCounts,
  parsedCommentIds,
  onOpenPostOrders,
  onSendPostToKitchen,
  autoSyncEnabled = true,
  autoSyncing = false,
  lastSyncedAt = null,
  onToggleAutoSync,
  isLiveMode = false,
  hasLiveFanpage = false,
  livePosts = [],
  syncedGroupPosts = [],
  liveOrderCounts = {},
  extensionVersion = null,
  onOpenGroupGuide,
  onOpenPasteOrder,
  onOpenImportModal,
  onImportLivePosts,
  onRefreshLivePosts,
  onSyncLivePost,
  onAddLivePostComments,
  onTogglePostAutoSync,
  onOpenLivePostOrders,
  triageActions = [],
  onApplyTriageAction,
  onDismissTriageAction,
  inquiries = [],
  onForceInquiryToOrder,
}: CommunityFeedViewProps) {
  const [posts, setPosts] = useState<FoodPost[]>(INITIAL_COMMUNITY_POSTS);
  const [showComposer, setShowComposer] = useState(false);
  const [syncingPostId, setSyncingPostId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"ALL" | PostSourceType>("ALL");

  // Hợp nhất bài viết thật từ Graph API + Extension + Nhập trực tiếp (không trùng ID)
  const unifiedLivePosts = useMemo(() => {
    const map = new Map<string, SocialPost>();
    for (const p of livePosts) map.set(p.id, p);
    for (const g of syncedGroupPosts) {
      const existing = map.get(g.id);
      if (!existing) {
        map.set(g.id, g);
      } else {
        // Giữ comments & autoSync mới nhất nếu cùng postId
        const mergedComments = [...(existing.comments ?? []), ...(g.comments ?? [])];
        const uniqueComments = Array.from(
          new Map(mergedComments.map((c) => [c.id, c])).values()
        );
        map.set(g.id, {
          ...existing,
          ...g,
          comments: uniqueComments.length > 0 ? uniqueComments : existing.comments,
          commentCount: Math.max(existing.commentCount, g.commentCount, uniqueComments.length),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [livePosts, syncedGroupPosts]);

  const countsBySource = useMemo(
    () => ({
      ALL: unifiedLivePosts.length,
      PAGE: unifiedLivePosts.filter((p) => p.sourceType === "PAGE").length,
      PROFILE: unifiedLivePosts.filter((p) => p.sourceType === "PROFILE").length,
      GROUP: unifiedLivePosts.filter((p) => p.sourceType === "GROUP").length,
    }),
    [unifiedLivePosts]
  );

  const filteredLivePosts = useMemo(
    () =>
      sourceFilter === "ALL"
        ? unifiedLivePosts
        : unifiedLivePosts.filter((p) => p.sourceType === sourceFilter),
    [unifiedLivePosts, sourceFilter]
  );

  // Chế độ LIVE: Tài khoản Tin Ting & Tài khoản Facebook thật (đủ 3 nguồn Fanpage · Trang cá nhân · Nhóm Facebook)
  if (isLiveMode) {
    const handleRefresh = async () => {
      if (!onRefreshLivePosts) return;
      setRefreshing(true);
      try {
        await onRefreshLivePosts();
      } finally {
        setRefreshing(false);
      }
    };

    const handleSyncOne = async (post: SocialPost) => {
      if (!onSyncLivePost) return;
      setSyncingPostId(post.id);
      try {
        await onSyncLivePost(post);
      } finally {
        setSyncingPostId(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F1E4EB] bg-white p-4 shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.2)]">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                hasLiveFanpage ? "bg-[#1877F2] text-white" : "bg-[#FDF2F8] text-[#A50064]"
              }`}
            >
              {hasLiveFanpage ? <Facebook className="h-5 w-5" /> : <Users className="h-5 w-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#1F0A16]">Bài viết Facebook</h2>
                <button
                  type="button"
                  onClick={onToggleAutoSync}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                    autoSyncEnabled
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      autoSyncEnabled ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                    }`}
                  />
                  {autoSyncing
                    ? "Đang đồng bộ…"
                    : autoSyncEnabled
                      ? `Tự động lên đơn${lastSyncedAt ? ` · ${lastSyncedAt}` : ""}`
                      : "Đang tạm dừng tự động"}
                </button>
                {extensionVersion && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10.5px] font-bold text-[#7E22CE]">
                    Extension v{extensionVersion}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#5B4352]">
                Import bài Fanpage, Trang cá nhân &amp; Nhóm Facebook — bình luận đặt món tự động lên đơn.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenImportModal && (
              <Button
                variant="primary"
                size="sm"
                icon={<PlusCircle className="h-4 w-4" />}
                onClick={() =>
                  onOpenImportModal(sourceFilter === "ALL" ? "PROFILE" : sourceFilter)
                }
              >
                Import bài viết
              </Button>
            )}
            {onOpenGroupGuide && (
              <Button
                variant="outline"
                size="sm"
                icon={
                  <span className="relative">
                    <Users className="h-4 w-4 text-[#7E22CE]" />
                    {extensionVersion && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-white" />
                    )}
                  </span>
                }
                onClick={onOpenGroupGuide}
              >
                Extension FB
              </Button>
            )}
            {hasLiveFanpage && onRefreshLivePosts && (
              <Button
                variant="outline"
                size="sm"
                disabled={refreshing}
                icon={
                  <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                }
                onClick={handleRefresh}
              >
                Tải lại
              </Button>
            )}
            {onImportLivePosts && (
              <Button
                variant="outline"
                size="sm"
                icon={<Download className="h-4 w-4" />}
                onClick={onImportLivePosts}
              >
                {hasLiveFanpage ? "Chọn bài FB" : "Nối Facebook"}
              </Button>
            )}
          </div>
        </div>

        {/* Thanh 🟡 Cần chị gật đầu 1 chạm (Sửa đơn · Hủy đơn · Đặt "như cũ" · Hết món) */}
        {triageActions.filter((t) => t.status === "PENDING").length > 0 && (
          <div className="space-y-2 rounded-3xl border border-amber-300 bg-amber-50/90 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>
                  Cần xác nhận 1 chạm ({triageActions.filter((t) => t.status === "PENDING").length})
                </span>
              </div>
              <span className="text-[11px] font-semibold text-amber-800">
                AI tự giữ lại để tránh sửa/hủy nhầm đơn đã nấu
              </span>
            </div>
            <div className="space-y-2">
              {triageActions
                .filter((t) => t.status === "PENDING")
                .map((action) => (
                  <div
                    key={action.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            action.kind === "CANCEL"
                              ? "bg-red-100 text-red-700"
                              : action.kind === "AMEND"
                                ? "bg-amber-100 text-amber-900"
                                : action.kind === "REPEAT"
                                  ? "bg-purple-100 text-purple-800"
                                  : action.kind === "SOLD_OUT"
                                    ? "bg-slate-200 text-slate-800"
                                    : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {action.kind === "CANCEL"
                            ? "Xin hủy đơn"
                            : action.kind === "AMEND"
                              ? "Đổi / thêm món"
                              : action.kind === "REPEAT"
                                ? "Đặt như cũ"
                                : action.kind === "SOLD_OUT"
                                  ? "Báo hết món"
                                  : "Báo đã CK"}
                        </span>
                        <span className="font-extrabold text-[#1F0A16]">{action.author}</span>
                        {action.targetOrderCode && (
                          <span className="font-mono font-bold text-[#A50064]">
                            {action.targetOrderCode}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-semibold text-[#1F0A16]">
                        {action.suggestedSummary}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                        Bình luận gốc: “{action.rawText}”
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {onApplyTriageAction && action.kind !== "PAYMENT_CLAIM" && (
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<Check className="h-3.5 w-3.5" />}
                          onClick={() => void onApplyTriageAction(action)}
                        >
                          {action.kind === "CANCEL"
                            ? "Xác nhận hủy"
                            : action.kind === "AMEND"
                              ? "Cập nhật đơn"
                              : action.kind === "REPEAT"
                                ? "Chốt đơn cũ"
                                : "Đánh dấu hết"}
                        </Button>
                      )}
                      {onDismissTriageAction && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<X className="h-3.5 w-3.5" />}
                          onClick={() => onDismissTriageAction(action.id)}
                        >
                          {action.kind === "PAYMENT_CLAIM" ? "Đã hiểu" : "Giữ nguyên"}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Bộ lọc 3 chế độ bài đăng: Tất cả · Fanpage · Trang cá nhân · Nhóm Facebook */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "Tất cả", icon: <Facebook className="h-3.5 w-3.5" /> },
                { id: "PAGE", label: "Fanpage", icon: <FileText className="h-3.5 w-3.5" /> },
                { id: "PROFILE", label: "Trang cá nhân", icon: <User className="h-3.5 w-3.5" /> },
                { id: "GROUP", label: "Nhóm Facebook", icon: <Users className="h-3.5 w-3.5" /> },
              ] as const
            ).map((tab) => {
              const active = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "border-[#A50064] bg-[#A50064] text-white shadow-2xs"
                      : "border-[#EADBE3] bg-white text-[#5B4352] hover:border-pink-200 hover:text-[#A50064]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-[#F6EEF2] text-[#5B4352]"
                    }`}
                  >
                    {countsBySource[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {onOpenPasteOrder && (
            <button
              type="button"
              onClick={onOpenPasteOrder}
              className="text-xs font-bold text-[#A50064] hover:underline cursor-pointer"
            >
              + Dán nhanh bình luận / ảnh / ghi âm
            </button>
          )}
        </div>

        {filteredLivePosts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFC7D5] bg-white px-6 py-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[#1F0A16]">
              {sourceFilter === "ALL"
                ? "Chưa có bài viết nào được import"
                : `Chưa có bài ${SOURCE_META[sourceFilter].label} nào`}
            </div>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-[#5B4352]">
              {sourceFilter === "GROUP"
                ? "Import bài Nhóm Facebook bằng link/nội dung ngay tại đây hoặc bật Extension Chrome trên tab Group để kéo bình luận tự động."
                : sourceFilter === "PROFILE"
                  ? "Import bài Trang cá nhân (dán link/nội dung hoặc dùng Extension) để bình luận đặt món tự động lên đơn."
                  : "Import bài từ Fanpage, Trang cá nhân hoặc Nhóm Facebook — hệ thống sẽ tự che PII và bóc đơn mỗi khi có bình luận mới."}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {onOpenImportModal && (
                <Button
                  size="md"
                  icon={<PlusCircle className="h-4 w-4" />}
                  onClick={() =>
                    onOpenImportModal(sourceFilter === "ALL" ? "PROFILE" : sourceFilter)
                  }
                >
                  {sourceFilter === "ALL"
                    ? "Import bài Facebook ngay"
                    : `Import bài ${SOURCE_META[sourceFilter].label}`}
                </Button>
              )}
              {onOpenGroupGuide && (
                <Button
                  size="md"
                  variant="outline"
                  icon={<Users className="h-4 w-4 text-[#7E22CE]" />}
                  onClick={onOpenGroupGuide}
                >
                  Dùng Extension Real-Time
                </Button>
              )}
              {onImportLivePosts && (
                <Button
                  size="md"
                  variant="outline"
                  icon={<Download className="h-4 w-4" />}
                  onClick={onImportLivePosts}
                >
                  {hasLiveFanpage ? "Chọn bài từ Facebook" : "Kết nối Facebook OAuth"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredLivePosts.map((post) => (
              <LiveSocialPostCard
                key={post.id}
                post={post}
                ordersFromPost={liveOrderCounts[post.id] ?? 0}
                parsedCommentIds={parsedCommentIds[post.id] ?? []}
                globalAutoSync={autoSyncEnabled}
                isSyncing={syncingPostId === post.id}
                canGraphSync={hasLiveFanpage && post.importedVia === "GRAPH_API"}
                onSyncPost={handleSyncOne}
                onAddComments={onAddLivePostComments}
                onTogglePostAutoSync={onTogglePostAutoSync}
                onOpenOrders={onOpenLivePostOrders}
                postInquiries={inquiries.filter(
                  (iq) => iq.postId === post.id || iq.postId === `social-${post.id}`
                )}
                onForceInquiryToOrder={onForceInquiryToOrder}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Chế độ DEMO: giữ bảng bài viết cộng đồng mẫu
  const handlePublish = (newPost: FoodPost) => {
    setPosts((prev) => [newPost, ...prev]);
    setShowComposer(false);
  };

  const handleAddComment = (postId: string, author: string, text: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const newComment = { id: `c-${Date.now()}`, author, text, time: "Vừa xong" };
    const updatedPost: FoodPost = {
      ...target,
      comments: [...target.comments, newComment],
    };
    setPosts((prev) => prev.map((p) => (p.id === postId ? updatedPost : p)));
    if (autoSyncEnabled) {
      void onSendPostToKitchen(updatedPost, { stayOnTab: true });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F1E4EB] bg-white p-4 shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.2)]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FDF2F8] text-[#A50064]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#1F0A16]">Bài viết</h2>
              <button
                type="button"
                onClick={onToggleAutoSync}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                  autoSyncEnabled
                    ? "border-emerald-200 bg-[#D1FAE5] text-[#047857]"
                    : "border-[#EADBE3] bg-[#FBF7F9] text-[#5B4352]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    autoSyncEnabled ? "bg-[#059669] animate-pulse" : "bg-slate-400"
                  }`}
                />
                {autoSyncEnabled ? "Tự động lên đơn" : "Tạm tắt"}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenGroupGuide && (
            <Button
              variant="outline"
              size="sm"
              icon={
                <span className="relative">
                  <Users className="h-4 w-4 text-[#A50064]" />
                  {extensionVersion && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-white" />
                  )}
                </span>
              }
              onClick={onOpenGroupGuide}
            >
              Group Facebook
            </Button>
          )}
          {onOpenPasteOrder && (
            <Button
              variant="outline"
              size="sm"
              icon={<PlusCircle className="h-4 w-4 text-[#A50064]" />}
              onClick={onOpenPasteOrder}
            >
              Thêm đơn
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            icon={<PlusCircle className="h-4 w-4" />}
            onClick={() => setShowComposer((v) => !v)}
          >
            {showComposer ? "Ẩn khung đăng bài" : "Đăng bài mới"}
          </Button>
        </div>
      </div>

      {syncedGroupPosts.length > 0 && (
        <div className="flex flex-col gap-4">
          {syncedGroupPosts.map((post) => (
            <LiveSocialPostCard
              key={post.id}
              post={post}
              ordersFromPost={liveOrderCounts[post.id] ?? 0}
              parsedCommentIds={parsedCommentIds[post.id] ?? []}
              globalAutoSync={autoSyncEnabled}
              isSyncing={syncingPostId === post.id}
              canGraphSync={false}
              onSyncPost={async (p) => {
                if (!onSyncLivePost) return;
                setSyncingPostId(p.id);
                try {
                  await onSyncLivePost(p);
                } finally {
                  setSyncingPostId(null);
                }
              }}
              onAddComments={onAddLivePostComments}
              onTogglePostAutoSync={onTogglePostAutoSync}
              onOpenOrders={onOpenLivePostOrders}
            />
          ))}
        </div>
      )}

      {showComposer && (
        <CreatePostForm
          onPublish={handlePublish}
          onCancel={() => setShowComposer(false)}
        />
      )}

      <div className="flex flex-col gap-4">
        {posts.map((post) => (
          <FoodPostCard
            key={post.id}
            post={post}
            orderCount={orderCounts[post.id] ?? 0}
            parsedCommentIds={parsedCommentIds[post.id] ?? []}
            onAddComment={handleAddComment}
            onOpenOrders={onOpenPostOrders}
            onSendToKitchen={onSendPostToKitchen}
          />
        ))}
      </div>
    </div>
  );
}

function LiveSocialPostCard({
  post,
  ordersFromPost,
  parsedCommentIds,
  globalAutoSync,
  isSyncing,
  canGraphSync,
  onSyncPost,
  onAddComments,
  onTogglePostAutoSync,
  onOpenOrders,
  postInquiries = [],
  onForceInquiryToOrder,
}: {
  post: SocialPost;
  ordersFromPost: number;
  parsedCommentIds: string[];
  globalAutoSync: boolean;
  isSyncing: boolean;
  canGraphSync: boolean;
  onSyncPost?: (post: SocialPost) => Promise<void>;
  onAddComments?: (post: SocialPost, comments: SocialComment[]) => Promise<void>;
  onTogglePostAutoSync?: (postId: string) => void;
  onOpenOrders?: (post: SocialPost) => void;
  postInquiries?: InquiryItem[];
  onForceInquiryToOrder?: (post: SocialPost, inquiry: InquiryItem) => Promise<void> | void;
}) {
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [showInquiries, setShowInquiries] = useState(false);
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);

  const meta = SOURCE_META[post.sourceType] ?? SOURCE_META.PAGE;
  const isSelling = looksLikeSellingPost(post);
  const postAutoOn = globalAutoSync && post.autoSync !== false;
  const parsedSet = useMemo(() => new Set(parsedCommentIds), [parsedCommentIds]);
  const comments = post.comments ?? [];
  const pendingComments = comments.filter((c) => !parsedSet.has(c.id));

  const channelLabel =
    post.importedVia === "GRAPH_API"
      ? "Graph API LIVE"
      : post.importedVia === "EXTENSION" || post.sourceDetail === "Đồng bộ qua Tin Ting Extension"
        ? "Extension Real-Time"
        : "Theo dõi Tin Ting";

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = commentText.trim();
    if (!raw || !onAddComments || submittingComment) return;
    setSubmittingComment(true);
    try {
      const prepared = raw.includes("\n")
        ? raw
        : commentAuthor.trim()
          ? `${commentAuthor.trim()}: ${raw}`
          : raw;
      const parsed = parseCommentLines(prepared, post.id);
      if (parsed.length > 0) {
        await onAddComments(post, parsed);
        setCommentText("");
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-3xl border bg-white p-4 shadow-2xs transition ${meta.borderClass}`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 font-extrabold text-[#1F0A16]">
                {meta.icon}
                {post.sourceName}
              </span>
              <span className="text-[#9CA3AF]">· {relativeTime(post.createdAt)}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <span className="rounded-full bg-[#F6EEF2] px-2 py-0.5 text-[10px] font-semibold text-[#5B4352]">
                {channelLabel}
              </span>
              {isSelling && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold text-[#A50064]">
                  <Sparkles className="h-3 w-3" /> Bài bán hàng
                </span>
              )}
            </div>
            {post.sourceDetail && (
              <div className="mt-0.5 text-[11px] text-[#6B7280]">{post.sourceDetail}</div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onTogglePostAutoSync && (
              <button
                type="button"
                onClick={() => onTogglePostAutoSync(post.id)}
                title="Bật/tắt tự động bóc bình luận thành đơn cho bài này"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  postAutoOn
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    postAutoOn ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                  }`}
                />
                {postAutoOn ? "Auto" : "Tắt Auto"}
              </button>
            )}
            {post.permalink && (
              <a
                href={post.permalink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#1877F2] hover:bg-blue-50"
              >
                Bài gốc <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          {post.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt=""
              className="h-44 w-full rounded-2xl object-cover md:h-36 md:w-56 md:shrink-0"
            />
          )}

          <p className="min-w-0 flex-1 line-clamp-5 whitespace-pre-line text-sm leading-relaxed text-[#374151]">
            {post.message}
          </p>
        </div>

        {/* Thực đơn chuẩn đã nhận diện (hỗ trợ đánh dấu Hết món) */}
        {post.detectedMenu && post.detectedMenu.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {post.detectedMenu.slice(0, 6).map((item) => (
              <span
                key={item.name}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  item.soldOut
                    ? "border-slate-200 bg-slate-100 text-slate-400 line-through"
                    : "border-[#F1E4EB] bg-[#FDF2F8]/60 text-[#1F0A16]"
                }`}
              >
                <span>{item.name}</span>
                {item.unitPrice > 0 && (
                  <span className={item.soldOut ? "text-slate-400" : "text-[#A50064]"}>
                    {Math.round(item.unitPrice / 1000)}k
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {/* Ngăn ⚪ Hỏi đáp khách cần trả lời (Zero False-Negative Trap) */}
        {postInquiries.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2">
            <button
              type="button"
              onClick={() => setShowInquiries((v) => !v)}
              className="flex w-full items-center justify-between text-left text-[11px] font-bold text-[#4B5563] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                Hỏi đáp khách chưa đặt món ({postInquiries.length}) · Đã lọc sạch khỏi bảng đơn
              </span>
              <span className="text-[#A50064]">{showInquiries ? "Thu gọn" : "Xem & trả lời"}</span>
            </button>
            {showInquiries && (
              <div className="mt-2 space-y-2">
                {postInquiries.map((iq) => (
                  <div
                    key={iq.id}
                    className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs space-y-1.5"
                  >
                    <div>
                      <span className="font-bold text-[#1F0A16]">{iq.author}: </span>
                      <span className="text-[#4B5563]">{iq.rawText}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FBF7F9] px-2.5 py-1.5 text-[11px] text-[#5B4352]">
                      <span className="min-w-0 flex-1">
                        <b className="text-[#A50064]">Gợi ý trả lời:</b> {iq.suggestedReply}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(iq.suggestedReply).catch(() => {});
                            setCopiedReplyId(iq.id);
                            window.setTimeout(() => setCopiedReplyId(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#EADBE3] bg-white px-2 py-1 text-[10.5px] font-bold text-[#1F0A16] hover:border-[#A50064] cursor-pointer"
                        >
                          {copiedReplyId === iq.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" /> Đã copy
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy trả lời
                            </>
                          )}
                        </button>
                        {onForceInquiryToOrder && (
                          <button
                            type="button"
                            onClick={() => void onForceInquiryToOrder(post, iq)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FDF2F8] px-2 py-1 text-[10.5px] font-bold text-[#A50064] hover:bg-pink-100 cursor-pointer"
                          >
                            + Vẫn lên đơn
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Danh sách bình luận gần nhất đã đồng bộ / nhập trên bài này */}
        {comments.length > 0 && (
          <div className="space-y-1.5 rounded-2xl border border-[#F1E4EB] bg-[#FBF7F9] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#5B4352]">
              <span>Bình luận gần nhất ({comments.length})</span>
              {pendingComments.length > 0 && (
                <span className="text-[#A50064]">{pendingComments.length} chờ bóc đơn</span>
              )}
            </div>
            <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {comments.slice(-5).map((c) => {
                const done = parsedSet.has(c.id);
                return (
                  <li
                    key={c.id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#1F0A16]">{c.author}: </span>
                      <span className="text-[#4B5563]">{c.text}</span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        done
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {done ? "Đã quét" : "Mới"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Khung nhận / dán bình luận mới trực tiếp cho bài viết (kích hoạt tự động lên đơn nếu Auto đang bật) */}
        {onAddComments && (
          <form onSubmit={handleSubmitComment} className="flex flex-wrap items-center gap-2">
            <input
              value={commentAuthor}
              onChange={(e) => setCommentAuthor(e.target.value)}
              placeholder="Tên khách"
              aria-label="Tên khách bình luận"
              className="w-28 rounded-xl border border-[#EADBE3] bg-white px-3 py-2 text-xs font-semibold text-[#1F0A16] outline-none focus:border-[#A50064]"
            />
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                postAutoOn
                  ? "Nhập / dán bình luận đặt món → tự động che PII & lên đơn…"
                  : "Nhập / dán bình luận mới vào bài viết…"
              }
              aria-label="Nội dung bình luận đặt món"
              className="min-w-[200px] flex-1 rounded-xl border border-[#EADBE3] bg-white px-3 py-2 text-xs text-[#1F0A16] outline-none focus:border-[#A50064]"
            />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!commentText.trim() || submittingComment}
              icon={
                submittingComment ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )
              }
            >
              {postAutoOn ? "Bóc đơn" : "Thêm"}
            </Button>
          </form>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
          <span className="inline-flex items-center gap-1 font-semibold">
            <MessageCircle className="h-3.5 w-3.5" />
            {Math.max(post.commentCount, comments.length)} bình luận
          </span>
          {post.reactionCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" />
              {post.reactionCount}
            </span>
          )}
          {(ordersFromPost > 0 || parsedCommentIds.length > 0) && (
            <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {ordersFromPost} đơn đã lên ({parsedCommentIds.length} bình luận đã quét)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSyncPost && (canGraphSync || pendingComments.length > 0) && (
            <Button
              size="sm"
              variant={pendingComments.length > 0 ? "primary" : "outline"}
              disabled={isSyncing}
              icon={
                isSyncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )
              }
              onClick={() => onSyncPost(post)}
            >
              {isSyncing
                ? "Đang đồng bộ…"
                : pendingComments.length > 0
                  ? `Lên đơn từ ${pendingComments.length} bình luận mới`
                  : ordersFromPost > 0
                    ? "Kéo bình luận mới"
                    : "Đọc bình luận & Lên đơn"}
            </Button>
          )}
          {ordersFromPost > 0 && onOpenOrders && (
            <Button
              size="sm"
              variant="outline"
              icon={<ShoppingBag className="h-3.5 w-3.5" />}
              onClick={() => onOpenOrders(post)}
            >
              Xem {ordersFromPost} đơn
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
