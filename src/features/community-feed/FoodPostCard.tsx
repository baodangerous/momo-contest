"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatVNDShort } from "@/lib/core-engine";
import type { FoodPost } from "./types";

interface FoodPostCardProps {
  post: FoodPost;
  orderCount: number;
  parsedCommentIds: string[];
  onAddComment: (postId: string, author: string, text: string) => void;
  onOpenOrders: (post: FoodPost) => void;
  onSendToKitchen: (post: FoodPost) => void;
}

export function FoodPostCard({
  post,
  orderCount,
  parsedCommentIds,
  onAddComment,
  onOpenOrders,
  onSendToKitchen,
}: FoodPostCardProps) {
  const parsed = new Set(parsedCommentIds);
  const pendingCount = post.comments.filter((c) => !parsed.has(c.id)).length;
  const [author, setAuthor] = useState("Cư dân mới");
  const [commentText, setCommentText] = useState("");

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(post.id, author.trim() || "Cư dân", commentText.trim());
    setCommentText("");
  };

  return (
    <Card padding="none" className="overflow-hidden flex flex-col md:flex-row">
        {/* Food Photo or Gradient Visual Banner */}
        <div
          role="button"
          tabIndex={0}
          title="Xem tất cả đơn của bài viết này"
          onClick={() => onOpenOrders(post)}
          onKeyDown={(e) => e.key === "Enter" && onOpenOrders(post)}
          className={`relative h-48 w-full cursor-pointer overflow-hidden bg-gradient-to-br md:h-auto md:min-h-64 md:w-72 md:shrink-0 ${post.accentGradient}`}
        >
          {post.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt={post.title}
              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-white/90 p-4 text-center">
              <UtensilsCrossed className="h-9 w-9 mb-1.5 opacity-90" />
              <span className="text-base font-extrabold tracking-tight">
                {post.shopName}
              </span>
            </div>
          )}

          {/* Top Floating Trust & Cutoff Badges */}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {post.trustLevel === "TRUSTED" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                Uy tín • {post.verifiedCount} đơn
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                <ShieldAlert className="h-3.5 w-3.5" />
                Người bán mới
              </span>
            )}
          </div>

          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1A0512]/70 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-white">
            <Clock className="h-3 w-3 text-[#F9A8D4]" />
            {post.cutoffTime}
          </span>
        </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        {/* Post Body (Minimal Text, Visual First) */}
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#A50064] truncate">
              {post.shopName}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-[#7A0047] shrink-0">
              <MapPin className="h-3 w-3" />
              {post.dropOffZone}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenOrders(post)}
            className="block text-left text-sm font-extrabold text-[#1A0512] leading-snug line-clamp-2 hover:text-[#A50064] cursor-pointer"
          >
            {post.title}
          </button>

          <button
            type="button"
            onClick={() => onOpenOrders(post)}
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              orderCount > 0
                ? "bg-[#A50064]/8 text-[#A50064] hover:bg-[#A50064]/12"
                : "bg-slate-50 text-[#6B7280] hover:bg-slate-100"
            }`}
          >
            <span>
              {orderCount > 0
                ? `${orderCount} đơn đã lên từ bài này`
                : "Chưa lên đơn nào từ bài này"}
              {pendingCount > 0 && orderCount > 0 && ` · ${pendingCount} comment mới chưa lên đơn`}
            </span>
            <span className="inline-flex items-center gap-1">
              Xem đơn
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>

          {/* Menu Pills */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {post.menuItems.map((m) => (
              <span
                key={m.name}
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1A0512]"
              >
                {m.name}{" "}
                <b className="text-[#A50064]">{formatVNDShort(m.price)}</b>
              </span>
            ))}
          </div>

          {/* Live Comments Section */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B7280]">
                <MessageCircle className="h-3.5 w-3.5" />
                Bình luận đặt món ({post.comments.length})
              </span>
              {pendingCount > 0 && (
                <Button
                  variant="ai"
                  size="sm"
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => onSendToKitchen(post)}
                >
                  {orderCount > 0
                    ? `Lên đơn thêm ${pendingCount} comment mới`
                    : `Lên đơn từ ${pendingCount} comment`}
                </Button>
              )}
            </div>

            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {post.comments.length === 0 ? (
                <p className="text-[11px] text-[#6B7280] italic">
                  Chưa có bình luận đặt món. Hãy là người đầu tiên đặt nhé!
                </p>
              ) : (
                post.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A0512]">{c.author}</span>
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-[#6B7280]">
                        {parsed.has(c.id) && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            đã thành đơn
                          </span>
                        )}
                        {c.time}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#374151]">{c.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      {/* Inline Comment Composer */}
      <form
        onSubmit={handleSubmitComment}
        className="border-t border-slate-100 bg-slate-50/70 p-3 flex items-center gap-1.5"
      >
        <input
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="Tên bạn"
          className="w-24 shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#A50064]"
        />
        <input
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="Bình luận đặt món (VD: Rào cổng Khu B 1 sườn bì...)"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#A50064]"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          icon={<Send className="h-3.5 w-3.5" />}
        >
          Đặt
        </Button>
      </form>
      </div>
    </Card>
  );
}

