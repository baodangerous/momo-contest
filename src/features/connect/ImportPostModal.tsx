"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  User,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { extractMenuFromPost } from "@/lib/merchant-agent";
import { stableTextHash } from "@/lib/comment-intelligence";
import type {
  PostMenuChip,
  PostSourceType,
  SocialComment,
  SocialPost,
} from "@/features/connect/types";

export interface ImportedScreenshot {
  base64: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface ImportPostModalProps {
  open: boolean;
  defaultSourceType?: PostSourceType;
  defaultShopName?: string;
  initialUrl?: string;
  initialText?: string;
  extensionVersion?: string | null;
  onClose: () => void;
  onOpenGroupGuide?: () => void;
  onSubmitPost: (
    post: SocialPost,
    autoParseNow: boolean,
    screenshots?: ImportedScreenshot[]
  ) => Promise<void> | void;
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
  return stableTextHash(str);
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
    out.push({
      id,
      author,
      text,
      createdAt: now,
      editHash: quickHash(text.toLowerCase()),
    });
  }
  return out;
}

async function readImageFile(file: File): Promise<ImportedScreenshot> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({
        base64,
        mimeType: file.type || "image/jpeg",
        previewUrl: dataUrl,
        name: file.name,
      });
    };
    reader.onerror = () => reject(new Error("Không đọc được file ảnh"));
    reader.readAsDataURL(file);
  });
}

export function ImportPostModal({
  open,
  defaultSourceType = "PROFILE",
  defaultShopName = "",
  initialUrl,
  initialText,
  extensionVersion = null,
  onClose,
  onOpenGroupGuide,
  onSubmitPost,
}: ImportPostModalProps) {
  const [modalTab, setModalTab] = useState<"IMPORT" | "COMPOSER">("IMPORT");
  const [sourceType, setSourceType] = useState<PostSourceType>(defaultSourceType);
  const [postUrl, setPostUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [message, setMessage] = useState("");
  const [commentsRaw, setCommentsRaw] = useState("");
  const [screenshots, setScreenshots] = useState<ImportedScreenshot[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [editingChip, setEditingChip] = useState<string | null>(null);
  const [chipPriceDraft, setChipPriceDraft] = useState("");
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

  // State cho Tab 2: Soạn bài bán 30 giây (Create-Once, Share-Everywhere)
  const [composerTitle, setComposerTitle] = useState("");
  const [composerDelivery, setComposerDelivery] = useState("Giao 11h30 – 12h15 · Sảnh S1–S3");
  const [composerItems, setComposerItems] = useState<Array<{ name: string; priceK: string }>>([
    { name: "Cơm tấm sườn bì chả", priceK: "45" },
    { name: "Cơm sườn bì", priceK: "35" },
    { name: "Trứng ốp la thêm", priceK: "10" },
  ]);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSourceType(defaultSourceType);
    if (initialUrl) {
      setPostUrl(initialUrl);
      if (/\/groups\//i.test(initialUrl)) setSourceType("GROUP");
      else if (/\/profile\.php|story_fbid=/i.test(initialUrl)) setSourceType("PROFILE");
    }
    if (initialText) {
      setMessage((prev) => prev || initialText);
    }
    setError(null);
    setHint(null);
    setCopiedCaption(false);
  }, [open, defaultSourceType, initialUrl, initialText]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  // 3-Second Live Menu Verification: trích xuất thực đơn tức thì khi người bán dán nội dung bài
  const liveDetectedMenu = useMemo<PostMenuChip[]>(() => {
    if (!message.trim()) return [];
    return extractMenuFromPost(message).slice(0, 8).map((item) => ({
      name: item.name,
      unitPrice: priceOverrides[item.name] ?? item.unitPrice,
      defaultUnit: item.defaultUnit,
      aliases: item.keywords,
    }));
  }, [message, priceOverrides]);

  const generatedComposerCaption = useMemo(() => {
    const shop = composerTitle.trim() || defaultShopName.trim() || "Bếp nhà hôm nay";
    const lines = composerItems
      .filter((it) => it.name.trim())
      .map((it) => {
        const p = Number(it.priceK);
        return Number.isFinite(p) && p > 0
          ? `• ${it.name.trim()}: ${p}k`
          : `• ${it.name.trim()}`;
      });
    const parts = [
      `🍱 ${shop} mở gom đơn nóng hổi ạ!`,
      composerDelivery.trim() ? `⏰ ${composerDelivery.trim()}` : "",
      "",
      lines.join("\n"),
      "",
      "👇 Cả nhà comment [Số lượng + Món + Tòa/Sảnh] bên dưới (bếp dùng Tin Ting tự chốt đơn, không lo sót đơn ạ!)",
      "🔗 Xem thực đơn & QR MoMo: https://momo-tin-ting.vercel.app",
    ].filter((l, idx) => l !== "" || (idx > 0 && idx < 6));
    return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }, [composerTitle, composerDelivery, composerItems, defaultShopName]);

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
          `Đã kết nối trực tiếp bài thật qua Facebook (${p.comments?.length ?? p.commentCount} bình luận).`
        );
      } else {
        setPrefetchedVia("MANUAL");
        setPrefetchedComments(null);
        setHint(
          typeof data.hint === "string"
            ? data.hint
            : "Đã nhận diện link bài viết. Bạn có thể dán thực đơn, bình luận hoặc thả ảnh chụp màn hình bên dưới."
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
    if (/\/groups\//i.test(val)) setSourceType("GROUP");
    else if (/\/profile\.php|story_fbid=/i.test(val)) setSourceType("PROFILE");
  };

  const handleAddScreenshots = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    try {
      const remaining = Math.max(0, 4 - screenshots.length);
      const picked = Array.from(files).slice(0, remaining);
      const loaded = await Promise.all(picked.map(readImageFile));
      setScreenshots((prev) => [...prev, ...loaded].slice(0, 4));
      setHint(
        `Đã thêm ${loaded.length} ảnh chụp màn hình — AI Vision sẽ tự ghép và khử trùng bình luận ở mép ảnh.`
      );
    } catch {
      setError("Không đọc được file ảnh. Vui lòng chọn ảnh PNG/JPG.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    const cleanUrl = postUrl.trim();
    if (!cleanMessage && !cleanUrl && !commentsRaw.trim() && screenshots.length === 0) {
      setError("Nhập ít nhất link bài, nội dung thực đơn, bình luận hoặc ảnh chụp màn hình.");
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
              ? "Trang cá nhân · Kết nối trực tiếp"
              : "Fanpage · Kết nối trực tiếp"
            : screenshots.length > 0
              ? `${activeMode.label} · ${screenshots.length} ảnh chụp cuộn`
              : `${activeMode.label} · Theo dõi tự động trên Tin Ting`,
        pageId: prefetchedPageId,
        message: cleanMessage || `Bài bán hàng từ ${finalSourceName}`,
        createdAt: new Date().toISOString(),
        permalink: cleanUrl || undefined,
        imageUrl: prefetchedImage || screenshots[0]?.previewUrl,
        detectedMenu: liveDetectedMenu.length > 0 ? liveDetectedMenu : undefined,
        commentCount: finalComments.length,
        reactionCount: 0,
        importedVia: prefetchedVia,
        autoSync,
        comments: finalComments,
      };

      const shouldAutoParse = autoSync && (finalComments.length > 0 || screenshots.length > 0);
      await onSubmitPost(post, shouldAutoParse, screenshots.length > 0 ? screenshots : undefined);
      setPostUrl("");
      setSourceName("");
      setMessage("");
      setCommentsRaw("");
      setScreenshots([]);
      setPriceOverrides({});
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

  const handleSubmitComposer = async (copyToClipboard: boolean) => {
    const validItems = composerItems
      .filter((it) => it.name.trim())
      .map<PostMenuChip>((it) => ({
        name: it.name.trim(),
        unitPrice: Math.max(0, Math.round((Number(it.priceK) || 0) * 1000)),
        defaultUnit: "phần",
      }));
    if (validItems.length === 0) {
      setError("Thêm ít nhất 1 món bán hôm nay.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (copyToClipboard && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(generatedComposerCaption).catch(() => {});
        setCopiedCaption(true);
      }

      const prefix = sourceType === "GROUP" ? "group" : sourceType === "PROFILE" ? "profile" : "page";
      const stableId = `${prefix}-smart-${quickHash(`${generatedComposerCaption}|${Date.now()}`)}`;
      const finalSourceName =
        sourceName.trim() ||
        composerTitle.trim() ||
        defaultShopName.trim() ||
        activeMode.label;

      const post: SocialPost = {
        id: stableId,
        platform: "FACEBOOK",
        sourceType,
        sourceName: finalSourceName,
        sourceDetail: `${activeMode.label} · Soạn nhanh Tin Ting (Thực đơn chuẩn 100%)`,
        message: generatedComposerCaption,
        createdAt: new Date().toISOString(),
        detectedMenu: validItems,
        commentCount: 0,
        reactionCount: 0,
        importedVia: "COMPOSER",
        autoSync: true,
        comments: [],
      };

      await onSubmitPost(post, false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu bài bán.");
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
              Import bài bán hàng &amp; Tự động chốt đơn
            </h2>
            <p className="mt-0.5 text-xs text-[#5B4352]">
              Một cửa duy nhất cho Fanpage, Trang cá nhân, Nhóm Facebook &amp; ảnh chụp Zalo.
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

        {/* 2 Tab chính: Nhập bài đa năng vs Soạn bài 30 giây */}
        <div className="border-b border-[#F1E4EB] bg-[#FBF7F9] px-5 py-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EADBE3] bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setModalTab("IMPORT");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                modalTab === "IMPORT"
                  ? "bg-[#A50064] text-white shadow-2xs"
                  : "text-[#5B4352] hover:text-[#A50064]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Dán link · Text · Ảnh chụp
            </button>
            <button
              type="button"
              onClick={() => {
                setModalTab("COMPOSER");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                modalTab === "COMPOSER"
                  ? "bg-[#A50064] text-white shadow-2xs"
                  : "text-[#5B4352] hover:text-[#A50064]"
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Soạn bài 30s (dán FB/Zalo)
            </button>
          </div>
        </div>

        {modalTab === "IMPORT" ? (
          <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-3.5 overflow-y-auto p-5">
            {/* 3-mode selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F0A16]">
                Nơi đăng bài bán hàng
              </label>
              <div className="grid grid-cols-3 gap-2">
                {MODE_OPTIONS.map((opt) => {
                  const active = sourceType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSourceType(opt.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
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

            {/* Link bài Facebook */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F0A16]">
                Link bài viết Facebook <span className="font-normal text-[#8A7280]">(tùy chọn — tự nhận diện chế độ)</span>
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
                Nội dung bài đăng &amp; thực đơn <span className="font-normal text-[#8A7280]">(AI tự rút món &amp; giá)</span>
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={"VD: Trưa nay bếp mở gom Cơm tấm Sảnh S1-S3:\n- Sườn bì chả 45k · Sườn bì 35k · Trứng ốp la 10k · Trà đào 20k"}
                className="w-full rounded-xl border border-[#EADBE3] px-3.5 py-2 text-xs leading-relaxed text-[#1F0A16] outline-none focus:border-[#A50064]"
              />

              {/* 3-Second Live Menu Verification Chips */}
              {liveDetectedMenu.length > 0 && (
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3 py-2">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-emerald-900">
                    <span>✓ Nhận diện {liveDetectedMenu.length} món (chạm vào giá để sửa nhanh)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {liveDetectedMenu.map((chip) => {
                      const isEd = editingChip === chip.name;
                      return isEd ? (
                        <span
                          key={chip.name}
                          className="inline-flex items-center gap-1 rounded-full border border-[#A50064] bg-white px-2 py-0.5 text-[11px] font-bold text-[#1F0A16]"
                        >
                          <span>{chip.name}</span>
                          <input
                            type="number"
                            value={chipPriceDraft}
                            onChange={(e) => setChipPriceDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const v = Math.max(0, Math.round(Number(chipPriceDraft) * 1000));
                                setPriceOverrides((prev) => ({ ...prev, [chip.name]: v }));
                                setEditingChip(null);
                              }
                            }}
                            className="w-12 rounded border border-pink-300 px-1 text-right text-[11px] outline-none"
                            autoFocus
                          />
                          <span>k</span>
                          <button
                            type="button"
                            onClick={() => {
                              const v = Math.max(0, Math.round(Number(chipPriceDraft) * 1000));
                              setPriceOverrides((prev) => ({ ...prev, [chip.name]: v }));
                              setEditingChip(null);
                            }}
                            className="text-emerald-600 cursor-pointer"
                            aria-label="Lưu giá"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </span>
                      ) : (
                        <button
                          key={chip.name}
                          type="button"
                          onClick={() => {
                            setEditingChip(chip.name);
                            setChipPriceDraft(String(Math.round(chip.unitPrice / 1000)));
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1F0A16] hover:border-[#A50064] cursor-pointer"
                        >
                          <span>{chip.name}</span>
                          <span className="text-[#A50064]">
                            {chip.unitPrice > 0 ? `${Math.round(chip.unitPrice / 1000)}k` : "Chưa có giá"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Multi-Screenshot Stitcher (1–4 ảnh chụp cuộn FB / Zalo / ảnh menu) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[#1F0A16]">
                  Hoặc tải 1–4 ảnh chụp màn hình{" "}
                  <span className="font-normal text-[#8A7280]">(comment cuộn FB/Zalo · ảnh menu)</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleAddScreenshots(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={screenshots.length >= 4}
                  className="inline-flex items-center gap-1 rounded-full border border-[#EADBE3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#A50064] hover:border-[#A50064] disabled:opacity-50 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Chọn ảnh ({screenshots.length}/4)
                </button>
              </div>
              {screenshots.length > 0 && (
                <div className="flex flex-wrap gap-2 rounded-xl border border-[#F1E4EB] bg-[#FBF7F9] p-2">
                  {screenshots.map((shot, idx) => (
                    <div key={`${shot.name}-${idx}`} className="relative h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shot.previewUrl} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Xóa ảnh"
                        className="absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <div className="flex flex-1 items-center text-[11px] text-[#5B4352]">
                    AI Vision tự ghép các ảnh cuộn &amp; khử trùng bình luận lặp ở mép ảnh.
                  </div>
                </div>
              )}
            </div>

            {/* Bình luận đặt món ban đầu (tùy chọn) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F0A16]">
                Bình luận khách đặt hiện có{" "}
                <span className="font-normal text-[#8A7280]">(có thể dán thẳng từ FB/Zalo hoặc để trống)</span>
              </label>
              <textarea
                rows={3}
                value={commentsRaw}
                onChange={(e) => setCommentsRaw(e.target.value)}
                placeholder={"VD:\nMèo Ú: Sảnh S2 phòng 1204 cho 1 sườn bì chả + 1 trứng ko hành 0912345678\nMinh Khôi: Tòa BA4 2 sườn bì ít cơm"}
                className="w-full rounded-xl border border-[#EADBE3] px-3.5 py-2 text-xs leading-relaxed text-[#1F0A16] outline-none focus:border-[#A50064]"
              />
            </div>

            {/* Toggle tự động bóc đơn */}
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#F1E4EB] bg-[#FDF2F8]/60 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-extrabold text-[#1F0A16]">
                  Tự động lên đơn ngay khi có bình luận mới
                </div>
                <div className="text-[11px] text-[#5B4352]">
                  Che SĐT/phòng 100% → lọc 7 ý định (bỏ hỏi dạo, tách sửa/hủy) → hiệu chuẩn điểm tin cậy.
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
        ) : (
          /* TAB 2: SOẠN BÀI BÁN 30 GIÂY — CREATE-ONCE, SHARE-EVERYWHERE */
          <div className="max-h-[78vh] space-y-3.5 overflow-y-auto p-5">
            <div className="rounded-2xl border border-pink-200/80 bg-[#FDF2F8]/70 px-3.5 py-2.5 text-xs text-[#5B4352]">
              <b className="text-[#A50064]">Soạn 1 lần — dán lên Group FB / Zalo:</b> Thực đơn &amp; giá được lưu chuẩn 100% ngay từ đầu, kèm dòng kêu gọi bình luận giúp AI chốt đơn không bao giờ sai giá.
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#1F0A16]">Tên đợt bán / Tên bếp</label>
                <input
                  value={composerTitle}
                  onChange={(e) => setComposerTitle(e.target.value)}
                  placeholder={defaultShopName || "VD: Bếp Cô Lan - Trưa nay"}
                  className="w-full rounded-xl border border-[#EADBE3] px-3 py-2 text-xs text-[#1F0A16] outline-none focus:border-[#A50064]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#1F0A16]">Giờ &amp; khu vực giao</label>
                <input
                  value={composerDelivery}
                  onChange={(e) => setComposerDelivery(e.target.value)}
                  placeholder="VD: Giao 11h30 · Sảnh S1-S3"
                  className="w-full rounded-xl border border-[#EADBE3] px-3 py-2 text-xs text-[#1F0A16] outline-none focus:border-[#A50064]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#1F0A16]">Thực đơn hôm nay</label>
                <button
                  type="button"
                  onClick={() => setComposerItems((prev) => [...prev, { name: "", priceK: "" }])}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#A50064] hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm món
                </button>
              </div>
              <div className="space-y-1.5">
                {composerItems.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      value={row.name}
                      onChange={(e) =>
                        setComposerItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                        )
                      }
                      placeholder={`Tên món ${idx + 1} (VD: Bún đậu đầy đủ)`}
                      className="flex-1 rounded-xl border border-[#EADBE3] px-3 py-1.5 text-xs text-[#1F0A16] outline-none focus:border-[#A50064]"
                    />
                    <div className="relative w-24">
                      <input
                        type="number"
                        value={row.priceK}
                        onChange={(e) =>
                          setComposerItems((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, priceK: e.target.value } : r))
                          )
                        }
                        placeholder="35"
                        className="w-full rounded-xl border border-[#EADBE3] py-1.5 pl-3 pr-7 text-right text-xs font-bold text-[#1F0A16] outline-none focus:border-[#A50064]"
                      />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#8A7280]">
                        k
                      </span>
                    </div>
                    {composerItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setComposerItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Xóa món"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold text-[#1F0A16]">Xem trước bài đăng sẵn sàng dán lên Facebook / Zalo</div>
              <pre className="whitespace-pre-wrap rounded-2xl border border-[#EADBE3] bg-[#FBF7F9] p-3 font-sans text-xs leading-relaxed text-[#374151]">
                {generatedComposerCaption}
              </pre>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1E4EB] pt-3">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
                Đóng
              </Button>
              <Button
                type="button"
                size="md"
                disabled={submitting}
                icon={copiedCaption ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                onClick={() => void handleSubmitComposer(true)}
              >
                Copy bài dán FB/Zalo &amp; Bật theo dõi
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
