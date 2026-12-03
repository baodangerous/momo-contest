"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { PostSourceType, SocialComment, SocialPost } from "@/features/connect/types";

interface ImportPostModalProps {
  open: boolean;
  defaultSourceType?: PostSourceType;
  defaultShopName?: string;
  extensionVersion?: string | null;
  onClose: () => void;
  onOpenGroupGuide?: () => void;
  onSubmitPost: (post: SocialPost, autoParseNow: boolean) => Promise<void> | void;
}

const MODE_OPTIONS: Array<{
  id: PostSourceType;
  label: string;
  placeholder: string;
  icon: React.ReactNode;
}> = [
  {
    id: "PAGE",
    label: "Fanpage",
    placeholder: "VD: Bếp Tin Ting - KTX Làng ĐH",
    icon: <FileText className="h-3.5 w-3.5" />,
  },
  {
    id: "PROFILE",
    label: "Trang cá nhân",
    placeholder: "VD: Trang cá nhân Bảo Đăng",
    icon: <User className="h-3.5 w-3.5" />,
  },
  {
    id: "GROUP",
    label: "Nhóm Facebook",
    placeholder: "VD: Cư dân Chung cư S1–S3",
    icon: <Users className="h-3.5 w-3.5" />,
  },
];

function quickHash(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

export function parseCommentLines(raw: string, postKey: string): SocialComment[] {
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const out: SocialComment[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length < 2) continue;

    let author = "Khách bình luận";
    let text = trimmed;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx > 1 && colonIdx <= 36) {
      const maybeAuthor = trimmed.slice(0, colonIdx).trim();
      const rest = trimmed.slice(colonIdx + 1).trim();
      if (rest.length >= 2 && !/^(https?|sdt|sđt|địa chỉ|ship|giao|lưu ý)$/i.test(maybeAuthor)) {
        author = maybeAuthor;
        text = rest;
      }
    }

    const id = `manual-${quickHash(`${postKey}|${author.toLowerCase()}|${text.toLowerCase()}`)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, author, text, createdAt: now });
  }
  return out;
}

export function ImportPostModal({
  open,
  defaultSourceType = "PROFILE",
  defaultShopName = "",
  extensionVersion = null,
  onClose,
  onOpenGroupGuide,
  onSubmitPost,
}: ImportPostModalProps) {
  const [sourceType, setSourceType] = useState<PostSourceType>(defaultSourceType);
  const [postUrl, setPostUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [message, setMessage] = useState("");
  const [commentsRaw, setCommentsRaw] = useState("");
  const [prefetchedPostId, setPrefetchedPostId] = useState<string | null>(null);
  const [prefetchedPageId, setPrefetchedPageId] = useState<string | undefined>(undefined);
  const [prefetchedImage, setPrefetchedImage] = useState<string | undefined>(undefined);
  const [prefetchedComments, setPrefetchedComments] = useState<SocialComment[] | null>(null);
  const [prefetchedVia, setPrefetchedVia] = useState<"GRAPH_API" | "MANUAL">("MANUAL");
  const [autoSync, setAutoSync] = useState(true);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSourceType(defaultSourceType);
    setError(null);
    setHint(null);
  }, [open, defaultSourceType]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const activeMode = MODE_OPTIONS.find((m) => m.id === sourceType) ?? MODE_OPTIONS[0];

  const handleFetchPreview = async () => {
    const trimmed = postUrl.trim();
    if (!trimmed) {
      setError("Hãy dán link bài viết Facebook trước khi bấm đọc link.");
      return;
    }
    setFetchingUrl(true);
    setError(null);
    setHint(null);
    try {
      const res = await fetch("/api/social/facebook/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.post) {
        setError(data.error || "Không đọc được link bài viết này.");
        return;
      }
      const p = data.post as SocialPost;
      setSourceType(p.sourceType);
      setPrefetchedPostId(p.id);
      setPrefetchedPageId(p.pageId);
      setPrefetchedImage(p.imageUrl);
      if (p.sourceName) setSourceName(p.sourceName);
      if (p.message) setMessage(p.message);
      if (data.via === "graph_api") {
        setPrefetchedVia("GRAPH_API");
        if (Array.isArray(p.comments) && p.comments.length > 0) {
          setPrefetchedComments(p.comments);
          setCommentsRaw(p.comments.map((c) => `${c.author}: ${c.text}`).join("\n"));
        }
        setHint(
          `Đã kết nối trực tiếp bài thật qua Facebook Graph API (${p.comments?.length ?? p.commentCount} bình luận).`
        );
      } else {
        setPrefetchedVia("MANUAL");
        setPrefetchedComments(null);
        setHint(
          typeof data.hint === "string"
            ? data.hint
            : "Đã nhận diện link bài viết. Bạn có thể dán nội dung thực đơn & bình luận bên dưới."
        );
      }
    } catch {
      setError("Lỗi kết nối khi đọc link bài viết.");
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleUrlChange = (val: string) => {
    setPostUrl(val);
    setPrefetchedPostId(null);
    setPrefetchedVia("MANUAL");
    // Tự nhận diện nhanh chế độ ngay khi dán link
    if (/\/groups\//i.test(val)) setSourceType("GROUP");
    else if (/\/profile\.php|story_fbid=/i.test(val)) setSourceType("PROFILE");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    const cleanUrl = postUrl.trim();
    if (!cleanMessage && !cleanUrl && !commentsRaw.trim()) {
      setError("Nhập ít nhất nội dung bài bán hàng, link bài hoặc bình luận đặt món.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const prefix = sourceType === "GROUP" ? "group" : sourceType === "PROFILE" ? "profile" : "page";
      const stableId =
        prefetchedPostId ||
        `${prefix}-${quickHash(`${cleanUrl}|${sourceName}|${cleanMessage.slice(0, 120)}|${Date.now()}`)}`;

      const finalSourceName =
        sourceName.trim() ||
        defaultShopName.trim() ||
        (sourceType === "GROUP"
          ? "Nhóm Facebook"
          : sourceType === "PROFILE"
            ? "Trang cá nhân"
            : "Fanpage Facebook");

      const finalComments =
        prefetchedVia === "GRAPH_API" && prefetchedComments && !commentsRaw.trim()
          ? prefetchedComments
          : parseCommentLines(commentsRaw, stableId);

      const post: SocialPost = {
        id: stableId,
        platform: "FACEBOOK",
        sourceType,
        sourceName: finalSourceName,
        sourceDetail:
          prefetchedVia === "GRAPH_API"
            ? sourceType === "PROFILE"
              ? "Trang cá nhân · Graph API"
              : "Fanpage · Graph API"
            : sourceType === "GROUP"
              ? "Nhóm Facebook · Theo dõi trên Tin Ting"
              : sourceType === "PROFILE"
                ? "Trang cá nhân · Theo dõi trên Tin Ting"
                : "Fanpage · Theo dõi trên Tin Ting",
        pageId: prefetchedPageId,
        message: cleanMessage || `Bài bán hàng từ ${finalSourceName}`,
        createdAt: new Date().toISOString(),
        permalink: cleanUrl || undefined,
        imageUrl: prefetchedImage,
        commentCount: finalComments.length,
        reactionCount: 0,
        importedVia: prefetchedVia,
        autoSync,
        comments: finalComments,
      };

      await onSubmitPost(post, autoSync && finalComments.length > 0);
      // Reset form sau khi import thành công
      setPostUrl("");
      setSourceName("");
      setMessage("");
      setCommentsRaw("");
      setPrefetchedPostId(null);
      setPrefetchedComments(null);
      setPrefetchedImage(undefined);
      setHint(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể nhập bài viết.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1A0512]/50 p-4 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-post-modal-title"
        className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#F1E4EB] px-5 py-4">
          <div>
            <h2 id="import-post-modal-title" className="text-base font-extrabold text-[#1F0A16]">
              Import bài đăng Facebook &amp; bật tự động lên đơn
            </h2>
            <p className="mt-0.5 text-xs text-[#5B4352]">
              Hỗ trợ đủ 3 chế độ: Fanpage, Trang cá nhân và Nhóm Facebook.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* 3-mode selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F0A16]">
              Chọn chế độ bài đăng
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const active = sourceType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSourceType(opt.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "border-[#A50064] bg-[#A50064] text-white shadow-xs"
                        : "border-[#EADBE3] bg-white text-[#5B4352] hover:border-pink-300 hover:text-[#A50064]"
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Link bài Facebook (optional, auto-fetch via Graph API or public OG) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F0A16]">
              Link bài viết Facebook <span className="font-normal text-[#8A7280]">(tùy chọn)</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={postUrl}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder="https://www.facebook.com/groups/... hoặc .../posts/..."
                  className="w-full rounded-xl border border-[#EADBE3] py-2 pl-9 pr-3 text-xs font-medium text-[#1F0A16] outline-none focus:border-[#A50064]"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={fetchingUrl || !postUrl.trim()}
                icon={fetchingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : undefined}
                onClick={handleFetchPreview}
              >
                {fetchingUrl ? "Đang đọc…" : "Đọc link"}
              </Button>
            </div>
          </div>

          {hint && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>{hint}</span>
            </div>
          )}

          {/* Tên nơi đăng */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F0A16]">
              Tên {activeMode.label}
            </label>
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder={activeMode.placeholder}
              className="w-full rounded-xl border border-[#EADBE3] px-3.5 py-2 text-sm text-[#1F0A16] outline-none focus:border-[#A50064]"
            />
          </div>

          {/* Nội dung bài bán hàng / Thực đơn */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F0A16]">
              Nội dung bài đăng &amp; thực đơn <span className="font-normal text-[#8A7280]">(AI dùng để bóc đúng món và giá)</span>
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={"VD: Trưa nay bếp mở gom Cơm tấm Sảnh S1-S3:\n- Sườn bì chả 45k · Trứng ốp la 10k · Trà đào 20k"}
              className="w-full rounded-xl border border-[#EADBE3] px-3.5 py-2 text-xs leading-relaxed text-[#1F0A16] outline-none focus:border-[#A50064]"
            />
          </div>

          {/* Bình luận đặt món ban đầu (tùy chọn) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F0A16]">
              Bình luận khách đặt hiện có{" "}
              <span className="font-normal text-[#8A7280]">(mỗi dòng 1 bình luận, có thể để trống rồi thêm sau)</span>
            </label>
            <textarea
              rows={3}
              value={commentsRaw}
              onChange={(e) => setCommentsRaw(e.target.value)}
              placeholder={"VD:\nMèo Ú: Sảnh S2 phòng 1204 cho 1 sườn bì chả + 1 trứng ko hành 0912345678\nMinh Khôi: Tòa BA4 2 sườn bì ít cơm"}
              className="w-full rounded-xl border border-[#EADBE3] px-3.5 py-2 text-xs leading-relaxed text-[#1F0A16] outline-none focus:border-[#A50064]"
            />
          </div>

          {/* Toggle tự động bóc đơn khi có bình luận */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#F1E4EB] bg-[#FDF2F8]/60 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-extrabold text-[#1F0A16]">
                Tự động lên đơn ngay khi có bình luận mới
              </div>
              <div className="text-[11px] text-[#5B4352]">
                Tự che SĐT/phòng → AI bóc món theo thực đơn bài → bỏ qua comment hỏi dạo &amp; chống trùng.
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#A50064]"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1E4EB] pt-3">
            {onOpenGroupGuide ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGroupGuide();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7E22CE] hover:underline cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" />
                {extensionVersion
                  ? `Hoặc kéo 1-click bằng Extension v${extensionVersion}`
                  : "Hoặc dùng Extension Chrome tự kéo"}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
                Hủy
              </Button>
              <Button
                type="submit"
                size="md"
                disabled={submitting}
                icon={submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              >
                {submitting ? "Đang import…" : "Import bài & Bật tự động"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
