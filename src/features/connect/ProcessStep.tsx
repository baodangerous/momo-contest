"use client";

import React, { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { SocialPost } from "@/features/connect/types";
import { shortSourceName } from "@/features/connect/utils";

export type ImportStage = "QUEUED" | "COMMENTS" | "MASKING" | "AI" | "DONE" | "SKIPPED" | "ERROR";

export interface PostImportResult {
  batchId: string;
  newComments: number;
  masked: number;
  orders: number;
  lowConfidence: number;
  /** Bình luận đã thành đơn từ trước (chống trùng bằng comment_hash) */
  duplicates: number;
  engine: "groq" | "gemini" | "fallback" | "none";
}

export type RunPostImport = (
  post: SocialPost,
  report: (stage: ImportStage) => void
) => Promise<PostImportResult>;

interface ProcessStepProps {
  posts: SocialPost[];
  runImport: RunPostImport;
  onFinish: (firstBatchId: string | null) => void;
}

const STAGE_TEXT: Record<ImportStage, string> = {
  QUEUED: "Đang chờ",
  COMMENTS: "Đang lấy bình luận…",
  MASKING: "Đang che SĐT, số phòng…",
  AI: "AI đang bóc đơn…",
  DONE: "Xong",
  SKIPPED: "Không có bình luận mới",
  ERROR: "Lỗi",
};

const ENGINE_TEXT: Record<PostImportResult["engine"], string> = {
  groq: "AI Groq",
  gemini: "AI Gemini",
  fallback: "bộ bóc dự phòng",
  none: "",
};

interface RowState {
  stage: ImportStage;
  result?: PostImportResult;
  error?: string;
}

export function ProcessStep({ posts, runImport, onFinish }: ProcessStepProps) {
  const [rows, setRows] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(posts.map((p) => [p.id, { stage: "QUEUED" as ImportStage }]))
  );
  const [finished, setFinished] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      // Chạy lần lượt từng bài: gói miễn phí của AI giới hạn số token mỗi phút
      for (const post of posts) {
        const update = (patch: Partial<RowState>) =>
          setRows((prev) => ({ ...prev, [post.id]: { ...prev[post.id], ...patch } }));
        try {
          const result = await runImport(post, (stage) => update({ stage }));
          update({ stage: result.newComments === 0 ? "SKIPPED" : "DONE", result });
        } catch (err) {
          update({ stage: "ERROR", error: err instanceof Error ? err.message : String(err) });
        }
      }
      setFinished(true);
    })();
  }, [posts, runImport]);

  const results = posts.map((p) => rows[p.id]?.result).filter(Boolean) as PostImportResult[];
  const totalOrders = results.reduce((s, r) => s + r.orders, 0);
  const totalLow = results.reduce((s, r) => s + r.lowConfidence, 0);
  const totalMasked = results.reduce((s, r) => s + r.masked, 0);
  const firstBatch = results.find((r) => r.orders > 0)?.batchId ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#1A0512]">
          {finished ? "Đã tạo đơn từ bài viết" : "Đang tạo đơn từ bài viết…"}
        </h1>
      </div>

      <ol className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {posts.map((post, i) => {
          const row = rows[post.id] ?? { stage: "QUEUED" as ImportStage };
          const running = ["COMMENTS", "MASKING", "AI"].includes(row.stage);
          return (
            <li
              key={post.id}
              className={`flex items-start gap-3 px-4 py-3.5 ${i > 0 ? "border-t border-slate-100" : ""}`}
            >
              <span className="mt-0.5">
                {row.stage === "DONE" || row.stage === "SKIPPED" ? (
                  <CircleCheck className="h-5 w-5 text-[#10B981]" />
                ) : row.stage === "ERROR" ? (
                  <CircleX className="h-5 w-5 text-[#EF4444]" />
                ) : running ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#A50064]" />
                ) : (
                  <Clock className="h-5 w-5 text-slate-300" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#6B7280]">{shortSourceName(post)}</div>
                <div className="truncate text-sm font-semibold text-[#1A0512]">
                  {post.message.split("\n")[0]}
                </div>
                <div
                  className={`mt-0.5 text-xs ${
                    row.stage === "ERROR" ? "text-[#B91C1C]" : "text-[#4B5563]"
                  }`}
                  aria-live="polite"
                >
                  {row.stage === "DONE" && row.result ? (
                    <>
                      <b className="text-[#1A0512]">{row.result.orders} đơn</b> từ{" "}
                      {row.result.newComments} bình luận
                      {row.result.duplicates > 0 && (
                        <> · {row.result.duplicates} bình luận đã có đơn từ trước</>
                      )}
                      {row.result.lowConfidence > 0 && (
                        <span className="text-amber-700"> · {row.result.lowConfidence} cần kiểm tra</span>
                      )}
                      {row.result.masked > 0 && <> · đã che {row.result.masked} SĐT/phòng</>}
                      {ENGINE_TEXT[row.result.engine] && <> · {ENGINE_TEXT[row.result.engine]}</>}
                    </>
                  ) : row.stage === "ERROR" ? (
                    row.error
                  ) : (
                    STAGE_TEXT[row.stage]
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {finished && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#10B981]/30 bg-emerald-50/60 px-4 py-3">
          <span className="text-sm text-[#065F46]">
            <b>{totalOrders} đơn</b> từ {results.filter((r) => r.orders > 0).length} bài viết
            {totalLow > 0 && <> · {totalLow} đơn cần kiểm tra (thẻ vàng)</>}
            {totalMasked > 0 && <> · đã che {totalMasked} SĐT/phòng</>}
          </span>
          <Button size="lg" onClick={() => onFinish(firstBatch)}>
            Mở bảng đơn hàng
          </Button>
        </div>
      )}
    </div>
  );
}
