"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Facebook,
  FileText,
  Heart,
  Loader2,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { SocialPost } from "@/features/connect/types";
import { looksLikeSellingPost, relativeTime } from "@/features/connect/utils";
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
  /** Chế độ LIVE (tài khoản thật: Chủ quán hoặc Fanpage Facebook): tách khỏi dữ liệu mẫu */
  isLiveMode?: boolean;
  /** true khi đã kết nối Facebook OAuth Fanpage thật */
  hasLiveFanpage?: boolean;
  livePosts?: SocialPost[];
  /** Các bài viết từ Group Facebook (hoặc trang cá nhân) được đồng bộ qua Tin Ting Extension */
  syncedGroupPosts?: SocialPost[];
  liveOrderCounts?: Record<string, number>;
  extensionVersion?: string | null;
  onOpenGroupGuide?: () => void;
  onOpenPasteOrder?: () => void;
  onImportLivePosts?: () => void;
  onRefreshLivePosts?: () => Promise<void>;
  onSyncLivePost?: (post: SocialPost) => Promise<void>;
  onOpenLivePostOrders?: (post: SocialPost) => void;
}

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
  onImportLivePosts,
  onRefreshLivePosts,
  onSyncLivePost,
  onOpenLivePostOrders,
}: CommunityFeedViewProps) {
  const [posts, setPosts] = useState<FoodPost[]>(INITIAL_COMMUNITY_POSTS);
  const [showComposer, setShowComposer] = useState(false);
  const [syncingPostId, setSyncingPostId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Chế độ LIVE: hiển thị bài viết THẬT từ Fanpage của tài khoản đang đăng nhập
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
                <h2 className="text-base font-extrabold text-[#1F0A16]">Bài viết</h2>
                {hasLiveFanpage ? (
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
                        ? `Real-time${lastSyncedAt ? ` · ${lastSyncedAt}` : ""}`
                        : "Đã tạm dừng"}
                  </button>
                ) : (
                  extensionVersion && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      Extension v{extensionVersion}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenGroupGuide && (
              <Button
                variant={hasLiveFanpage ? "outline" : "primary"}
                size="sm"
                icon={
                  <span className="relative">
                    <Users className={`h-4 w-4 ${hasLiveFanpage ? "text-[#7E22CE]" : "text-white"}`} />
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
            {!hasLiveFanpage && onOpenPasteOrder && (
              <Button
                variant="outline"
                size="sm"
                icon={<PlusCircle className="h-4 w-4 text-[#A50064]" />}
                onClick={onOpenPasteOrder}
              >
                Thêm đơn
              </Button>
            )}
            {hasLiveFanpage && onRefreshLivePosts && (
              <Button
                variant="outline"
                size="sm"
                disabled={refreshing}
                icon={
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                }
                onClick={handleRefresh}
              >
                Tải lại
              </Button>
            )}
            {onImportLivePosts && (
              <Button
                variant={hasLiveFanpage ? "primary" : "outline"}
                size="sm"
                icon={<Download className="h-4 w-4" />}
                onClick={onImportLivePosts}
              >
                {hasLiveFanpage ? "Chọn bài" : "Nối Fanpage"}
              </Button>
            )}
          </div>
        </div>

        {syncedGroupPosts.length > 0 && (
          <SyncedGroupPostsSection
            posts={syncedGroupPosts}
            liveOrderCounts={liveOrderCounts}
            parsedCommentIds={parsedCommentIds}
            onOpenLivePostOrders={onOpenLivePostOrders}
          />
        )}

        {livePosts.length === 0 && syncedGroupPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[#1A0512]">Chưa có bài viết</div>
            <p className="mx-auto max-w-sm text-xs text-[#6B7280]">
              Đồng bộ bài từ Group Facebook hoặc dán bình luận để tạo đơn.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {onOpenGroupGuide && (
                <Button size="md" icon={<Users className="h-4 w-4" />} onClick={onOpenGroupGuide}>
                  Group Facebook
                </Button>
              )}
              {onOpenPasteOrder && (
                <Button
                  size="md"
                  variant="outline"
                  icon={<PlusCircle className="h-4 w-4" />}
                  onClick={onOpenPasteOrder}
                >
                  Thêm đơn
                </Button>
              )}
              {hasLiveFanpage && onImportLivePosts && (
                <Button
                  size="md"
                  variant="outline"
                  icon={<Download className="h-4 w-4" />}
                  onClick={onImportLivePosts}
                >
                  Chọn bài Fanpage
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {livePosts.map((post) => {
              const ordersFromPost = liveOrderCounts[post.id] ?? 0;
              const syncedComments = parsedCommentIds[post.id]?.length ?? 0;
              const isSelling = looksLikeSellingPost(post);
              const isSyncing = syncingPostId === post.id;

              return (
                <article
                  key={post.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-pink-200"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#1A0512]">
                            <FileText className="h-3.5 w-3.5 text-[#1877F2]" />
                            {post.sourceName}
                          </span>
                          <span className="text-[#9CA3AF]">
                            · {relativeTime(post.createdAt)}
                          </span>
                          {isSelling && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold text-[#A50064]">
                              <Sparkles className="h-3 w-3" /> Bài bán hàng
                            </span>
                          )}
                        </div>
                        {post.sourceDetail && (
                          <div className="mt-0.5 text-[11px] text-[#6B7280]">
                            {post.sourceDetail}
                          </div>
                        )}
                      </div>

                      {post.permalink && (
                        <a
                          href={post.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#1877F2] hover:bg-blue-50"
                        >
                          Bài gốc <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-col gap-3 md:flex-row md:items-start">
                      {post.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={post.imageUrl}
                          alt=""
                          className="h-44 w-full rounded-xl object-cover md:h-36 md:w-56 md:shrink-0"
                        />
                      )}

                      <p className="min-w-0 flex-1 line-clamp-5 whitespace-pre-line text-sm leading-relaxed text-[#374151]">
                        {post.message}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <MessageCircle className="h-3.5 w-3.5" />
                        {post.commentCount} bình luận
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" />
                        {post.reactionCount}
                      </span>
                      {ordersFromPost > 0 && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {ordersFromPost} đơn đã lên ({syncedComments} bình luận đã đọc)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onSyncLivePost && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={isSyncing}
                          icon={
                            isSyncing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )
                          }
                          onClick={() => handleSyncOne(post)}
                        >
                          {isSyncing
                            ? "Đang đồng bộ bình luận…"
                            : ordersFromPost > 0
                              ? "Kéo bình luận mới"
                              : "Đọc bình luận & Lên đơn"}
                        </Button>
                      )}
                      {ordersFromPost > 0 && onOpenLivePostOrders && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<ShoppingBag className="h-3.5 w-3.5" />}
                          onClick={() => onOpenLivePostOrders(post)}
                        >
                          Xem {ordersFromPost} đơn
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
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
    // Tự động bóc tách đơn real-time ngay khi có bình luận mới!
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
        <SyncedGroupPostsSection
          posts={syncedGroupPosts}
          liveOrderCounts={liveOrderCounts}
          parsedCommentIds={parsedCommentIds}
          onOpenLivePostOrders={onOpenLivePostOrders}
        />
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

function SyncedGroupPostsSection({
  posts,
  liveOrderCounts,
  parsedCommentIds,
  onOpenLivePostOrders,
}: {
  posts: SocialPost[];
  liveOrderCounts: Record<string, number>;
  parsedCommentIds: Record<string, string[]>;
  onOpenLivePostOrders?: (post: SocialPost) => void;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#7E22CE]">
          <Users className="h-3.5 w-3.5" />
          Bài đăng Group Facebook đã đồng bộ ({posts.length})
        </h3>
        <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[10.5px] font-bold text-[#7E22CE]">
          Tin Ting Extension · Real-Time
        </span>
      </div>
      <div className="flex flex-col gap-4">
        {posts.map((post) => {
          const ordersFromPost = liveOrderCounts[post.id] ?? 0;
          const syncedComments = parsedCommentIds[post.id]?.length ?? 0;
          return (
            <article
              key={post.id}
              className="flex flex-col justify-between rounded-2xl border border-purple-200/90 bg-white p-4 shadow-2xs transition hover:border-[#A50064]/50"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#1A0512]">
                        <Users className="h-3.5 w-3.5 text-[#7E22CE]" />
                        {post.sourceName}
                      </span>
                      <span className="text-[#9CA3AF]">· {relativeTime(post.createdAt)}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-[#7E22CE]">
                        <Sparkles className="h-3 w-3" />
                        {post.sourceType === "GROUP" ? "Group Facebook" : "Extension LIVE"}
                      </span>
                    </div>
                  </div>
                  {post.permalink && (
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#1877F2]"
                      title="Mở bài Group trên Facebook"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>

                <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-[#374151]">
                  {post.message || "Bài bán hàng đồng bộ từ Group Facebook"}
                </p>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <MessageCircle className="h-3.5 w-3.5" />
                    {post.commentCount} bình luận
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {ordersFromPost} đơn ({syncedComments} bình luận đã quét)
                  </span>
                </div>

                {onOpenLivePostOrders && (
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<ShoppingBag className="h-3.5 w-3.5" />}
                    onClick={() => onOpenLivePostOrders(post)}
                  >
                    Xem {ordersFromPost} đơn
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
