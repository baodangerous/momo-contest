"use client";

import React, { useState } from "react";
import { PlusCircle, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CreatePostForm } from "./CreatePostForm";
import { FoodPostCard } from "./FoodPostCard";
import { INITIAL_COMMUNITY_POSTS, type FoodPost } from "./types";

interface CommunityFeedViewProps {
  orderCounts: Record<string, number>;
  parsedCommentIds: Record<string, string[]>;
  onOpenPostOrders: (post: FoodPost) => void;
  onSendPostToKitchen: (post: FoodPost) => void;
}

export function CommunityFeedView({
  orderCounts,
  parsedCommentIds,
  onOpenPostOrders,
  onSendPostToKitchen,
}: CommunityFeedViewProps) {
  const [posts, setPosts] = useState<FoodPost[]>(INITIAL_COMMUNITY_POSTS);
  const [showComposer, setShowComposer] = useState(false);

  const handlePublish = (newPost: FoodPost) => {
    setPosts((prev) => [newPost, ...prev]);
    setShowComposer(false);
  };

  const handleAddComment = (postId: string, author: string, text: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `c-${Date.now()}`, author, text, time: "Vừa xong" },
              ],
            }
          : p
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#A50064] to-[#E1147B] text-white shadow-xs">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#1A0512]">
              Cộng đồng Đặt món Cư dân &amp; KTX
            </h2>
            <p className="text-xs text-[#6B7280]">
              Bấm vào một bài để xem tất cả đơn của bài đó. Comment mới thì bấm
              “Bóc thêm” để cộng vào đơn cũ.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="md"
          icon={<PlusCircle className="h-4 w-4" />}
          onClick={() => setShowComposer((v) => !v)}
        >
          {showComposer ? "Ẩn khung đăng bài" : "Đăng bài gom món mới"}
        </Button>
      </div>

      {showComposer && (
        <CreatePostForm
          onPublish={handlePublish}
          onCancel={() => setShowComposer(false)}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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

