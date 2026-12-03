"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Facebook,
  FileText,
  Heart,
  Loader2,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type {
  FacebookPageSummary,
  PostSourceType,
  SocialConnection,
  SocialPost,
} from "@/features/connect/types";
import { looksLikeSellingPost, relativeTime } from "@/features/connect/utils";

export interface ImportedPostInfo {
  orders: number;
  parsedCommentIds: string[];
}

interface ImportStepProps {
  connection: SocialConnection | null;
  imported: Record<string, ImportedPostInfo>;
  syncedGroupPosts?: SocialPost[];
  onImport: (posts: SocialPost[]) => void;
  onPostsLoaded?: (posts: SocialPost[], pages: FacebookPageSummary[]) => void;
  onGoToWorkspace?: () => void;
  onOpenGroupGuide?: () => void;
  onOpenPasteOrder?: () => void;
  onOpenImportModal?: (sourceType?: PostSourceType) => void;
}

const SOURCE_ICON: Record<SocialPost["sourceType"], React.ReactNode> = {
  PAGE: <FileText className="h-3.5 w-3.5" />,
  GROUP: <Users className="h-3.5 w-3.5" />,
  PROFILE: <User className="h-3.5 w-3.5" />,
};

function newCommentCount(post: SocialPost, info?: ImportedPostInfo): number {
  if (!info) return post.commentCount;
  if (post.comments) {
    const done = new Set(info.parsedCommentIds);
    return post.comments.filter((c) => !done.has(c.id)).length;
  }
  return Math.max(0, post.commentCount - info.parsedCommentIds.length);
}

export function ImportStep({
  connection,
  imported,
  syncedGroupPosts = [],
  onImport,
  onPostsLoaded,
  onGoToWorkspace,
  onOpenGroupGuide,
  onOpenPasteOrder,
  onOpenImportModal,
}: ImportStepProps) {
  const isLive = !connection || connection.mode === "LIVE";
  const hasFacebookOAuth = Boolean(connection && connection.mode === "LIVE");
  const [posts, setPosts] = useState<SocialPost[] | null>(hasFacebookOAuth || connection ? null : []);
  const [pages, setPages] = useState<FacebookPageSummary[]>([]);
  const [grantedPermissions, setGrantedPermissions] = useState<string[]>([]);
  const [missingPermissions, setMissingPermissions] = useState<string[]>([]);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(connection));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("ALL");
  const [sourceTypeFilter, setSourceTypeFilter] = useState<"ALL" | "PAGE" | "PROFILE" | "GROUP">(
    "ALL"
  );
  const [sellingOnly, setSellingOnly] = useState(false);

  const fetchPosts = useCallback(() => {
    if (!connection) {
      setPosts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const mode = connection.mode === "LIVE" ? "live" : "mock";
    fetch(`/api/social/facebook?action=posts&mode=${mode}`, { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ ok: r.ok, status: r.status, data: d })))
      .then(({ ok, data }) => {
        if (!ok || !Array.isArray(data.posts)) {
          throw new Error(data.error ?? "Không tải được bài viết từ Facebook");
        }
        const loadedPosts = data.posts as SocialPost[];
        const loadedPages = Array.isArray(data.pages)
          ? (data.pages as FacebookPageSummary[])
          : [];
        setPosts(loadedPosts);
        setPages(loadedPages);
        setGrantedPermissions(
          Array.isArray(data.grantedPermissions) ? data.grantedPermissions : []
        );
        setMissingPermissions(
          Array.isArray(data.missingPermissions) ? data.missingPermissions : []
        );
        setWarning(typeof data.warning === "string" ? data.warning : null);
        onPostsLoaded?.(loadedPosts, loadedPages);

        // Chọn sẵn các bài bán hàng còn bình luận chưa thành đơn
        setSelected(
          new Set(
            loadedPosts
              .filter(
                (p) =>
                  looksLikeSellingPost(p) && newCommentCount(p, imported[p.id]) > 0
              )
              .map((p) => p.id)
          )
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
    // imported chỉ dùng cho lựa chọn ban đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection?.mode, Boolean(connection)]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const allPosts = useMemo(() => {
    const map = new Map<string, SocialPost>();
    for (const p of posts ?? []) map.set(p.id, p);
    for (const g of syncedGroupPosts) {
      if (!map.has(g.id)) map.set(g.id, g);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [posts, syncedGroupPosts]);

  const countsByType = useMemo(
    () => ({
      ALL: allPosts.length,
      PAGE: allPosts.filter((p) => p.sourceType === "PAGE").length,
      PROFILE: allPosts.filter((p) => p.sourceType === "PROFILE").length,
      GROUP: allPosts.filter((p) => p.sourceType === "GROUP").length,
    }),
    [allPosts]
  );

  const sources = useMemo(
    () => Array.from(new Set(allPosts.map((p) => p.sourceName))),
    [allPosts]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPosts.filter(
      (p) =>
        (sourceTypeFilter === "ALL" || p.sourceType === sourceTypeFilter) &&
        (source === "ALL" || p.sourceName === source) &&
        (!sellingOnly || looksLikeSellingPost(p)) &&
        (!q ||
          p.message.toLowerCase().includes(q) ||
          p.sourceName.toLowerCase().includes(q))
    );
  }, [allPosts, query, source, sourceTypeFilter, sellingOnly]);

  const chosen = allPosts.filter((p) => selected.has(p.id));
  const chosenComments = chosen.reduce(
    (s, p) => s + newCommentCount(p, imported[p.id]),
    0
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1A0512]">
            Chọn bài đăng để bóc đơn
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            {isLive
              ? "Hỗ trợ đầy đủ bài đăng từ Fanpage, Trang cá nhân và Nhóm Facebook — tự động bóc bình luận thành đơn."
              : "Dữ liệu mẫu để xem thử luồng lên đơn từ bài viết."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLive && onOpenImportModal && (
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                onOpenImportModal(sourceTypeFilter === "ALL" ? "PROFILE" : sourceTypeFilter)
              }
              icon={<PlusCircle className="h-3.5 w-3.5" />}
            >
              Nhập bài Facebook
            </Button>
          )}
          {connection && (
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={fetchPosts}
              icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Làm mới bài viết
            </Button>
          )}
        </div>
      </div>

      {/* Thanh hiển thị Fanpage đang kết nối (chế độ LIVE) */}
      {hasFacebookOAuth && pages.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs">
          <span className="font-bold text-emerald-900">
            Fanpage đã kết nối ({pages.length}):
          </span>
          {pages.map((pg) => (
            <span
              key={pg.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 font-semibold text-[#1A0512]"
            >
              <FileText className="h-3 w-3 text-[#1877F2]" />
              {pg.name}
              {typeof pg.followersCount === "number" && (
                <span className="text-[#6B7280]">
                  · {pg.followersCount.toLocaleString("vi-VN")} theo dõi
                </span>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Cảnh báo rõ ràng khi thiếu quyền Fanpage hoặc chưa có Fanpage nào */}
      {hasFacebookOAuth && (warning || missingPermissions.length > 0) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <div className="font-extrabold">Cần kiểm tra quyền Fanpage Facebook</div>
              <p className="leading-relaxed">{warning}</p>
              {missingPermissions.length > 0 && (
                <p className="text-[11px] text-amber-800">
                  Quyền còn thiếu:{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                    {missingPermissions.join(", ")}
                  </code>
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-6">
            <Button
              size="sm"
              onClick={() => {
                window.location.href = "/api/auth/facebook/start?rerequest=1";
              }}
            >
              Cấp lại quyền Fanpage trên Facebook
            </Button>
            {onGoToWorkspace && (
              <Button size="sm" variant="outline" onClick={onGoToWorkspace}>
                Vào bảng đơn (dán bài / dùng tiện ích Chrome)
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Bộ lọc 3 nguồn bài đăng Facebook: Fanpage · Trang cá nhân · Nhóm Facebook */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "ALL", label: "Tất cả", icon: <Facebook className="h-3.5 w-3.5" /> },
            { id: "PAGE", label: "Fanpage", icon: <FileText className="h-3.5 w-3.5" /> },
            { id: "PROFILE", label: "Trang cá nhân", icon: <User className="h-3.5 w-3.5" /> },
            { id: "GROUP", label: "Nhóm Facebook", icon: <Users className="h-3.5 w-3.5" /> },
          ] as const
        ).map((tab) => {
          const active = sourceTypeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceTypeFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                active
                  ? "border-[#A50064] bg-[#A50064] text-white shadow-2xs"
                  : "border-slate-200 bg-white text-[#4B5563] hover:border-pink-200 hover:text-[#A50064]"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-[#6B7280]"
                }`}
              >
                {countsByType[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Hướng dẫn & nhập nhanh theo từng chế độ: Fanpage · Trang cá nhân · Nhóm Facebook */}
      {isLive && sourceTypeFilter === "PAGE" && countsByType.PAGE === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-950">
          <div>
            <div className="font-extrabold">Import bài đăng Fanpage</div>
            <p className="mt-0.5 text-blue-900/80">
              {hasFacebookOAuth
                ? "Chưa thấy bài trên Fanpage bạn quản lý. Bạn có thể cấp lại quyền hoặc dán trực tiếp link & nội dung bài Fanpage."
                : "Kết nối Facebook để tự kéo bài Fanpage qua Graph API, hoặc nhập trực tiếp link/nội dung bài Fanpage ngay."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenImportModal && (
              <Button size="sm" onClick={() => onOpenImportModal("PAGE")}>
                Nhập bài Fanpage
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                window.location.href = "/api/auth/facebook/start?rerequest=1";
              }}
            >
              {hasFacebookOAuth ? "Cấp lại quyền Fanpage" : "Kết nối Facebook"}
            </Button>
          </div>
        </div>
      )}

      {isLive &&
        sourceTypeFilter === "PROFILE" &&
        countsByType.PROFILE === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-950">
            <div>
              <div className="font-extrabold">Import bài đăng trên Trang cá nhân</div>
              <p className="mt-0.5 text-blue-900/80">
                {grantedPermissions.includes("user_posts")
                  ? "Chưa thấy bài công khai qua Graph API — bạn vẫn có thể nhập link bài Trang cá nhân hoặc dùng Extension Chrome."
                  : "Nhập trực tiếp bài Trang cá nhân (kèm bật tự động bóc comment), kéo bằng Extension Chrome, hoặc cấp quyền user_posts."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenImportModal && (
                <Button size="sm" onClick={() => onOpenImportModal("PROFILE")}>
                  Nhập bài Trang cá nhân
                </Button>
              )}
              {hasFacebookOAuth && !grantedPermissions.includes("user_posts") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    window.location.href = "/api/auth/facebook/start?profile=1&rerequest=1";
                  }}
                >
                  Cấp quyền user_posts
                </Button>
              )}
              {onOpenGroupGuide && (
                <Button size="sm" variant="outline" onClick={onOpenGroupGuide}>
                  Dùng Extension
                </Button>
              )}
            </div>
          </div>
        )}

      {isLive && sourceTypeFilter === "GROUP" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-purple-50/70 px-4 py-3 text-xs text-purple-950">
          <div>
            <div className="font-extrabold">Import &amp; đồng bộ bài đăng Nhóm Facebook</div>
            <p className="mt-0.5 text-purple-900/80">
              Meta đã khóa Groups API từ v19.0 — hãy nhập bài Nhóm ngay tại đây hoặc dùng Tin Ting Extension (tự quét comment real-time).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenImportModal && (
              <Button size="sm" onClick={() => onOpenImportModal("GROUP")}>
                Nhập bài Nhóm ngay
              </Button>
            )}
            {onOpenGroupGuide && (
              <Button size="sm" variant="outline" onClick={onOpenGroupGuide}>
                Mở hướng dẫn Extension
              </Button>
            )}
            {onOpenPasteOrder && (
              <Button size="sm" variant="outline" onClick={onOpenPasteOrder}>
                Dán bình luận nhanh
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <span className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-[#1A0512]">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#1877F2] text-white">
              <Facebook className="h-3 w-3" />
            </span>
            {connection?.accountName || "Tài khoản Tin Ting"}
            {connection?.mode === "MOCK" ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700">
                demo
              </span>
            ) : (
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">
                LIVE
              </span>
            )}
          </span>
          <label className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo nội dung bài hoặc tên Fanpage…"
              aria-label="Tìm bài viết"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#A50064]"
            />
          </label>
          <Select
            value={source}
            onChange={setSource}
            ariaLabel="Lọc theo nơi đăng"
            size="md"
            neutralValue="ALL"
            options={[
              { value: "ALL", label: "Tất cả nơi đăng" },
              ...sources.map((s) => ({ value: s, label: s })),
            ]}
          />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold text-[#4B5563]">
            <input
              type="checkbox"
              checked={sellingOnly}
              onChange={(e) => setSellingOnly(e.target.checked)}
              className="h-4 w-4 accent-[#A50064]"
            />
            Chỉ bài bán hàng
          </label>
        </div>

        {loading && !posts && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#6B7280]">
            <Loader2 className="h-4 w-4 animate-spin" /> Đang tải bài viết từ Facebook…
          </div>
        )}
        {error && (
          <div className="flex flex-col items-start gap-3 px-4 py-10 text-sm text-[#B91C1C]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
            {hasFacebookOAuth && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  window.location.href = "/api/auth/facebook/start?rerequest=1";
                }}
              >
                Đăng nhập lại Facebook
              </Button>
            )}
          </div>
        )}
        {!loading && posts !== null && visible.length === 0 && (
          <div className="space-y-3 py-12 text-center text-sm text-[#6B7280]">
            <p>Chưa có bài viết nào trong mục này.</p>
            {isLive && (
              <p className="mx-auto max-w-md text-xs text-[#9CA3AF]">
                Bạn có thể bấm <b>“Nhập bài Facebook”</b> để đưa bài từ Fanpage, Trang cá nhân hoặc Nhóm Facebook vào ngay.
              </p>
            )}
            {isLive && onOpenImportModal && (
              <Button
                size="sm"
                onClick={() =>
                  onOpenImportModal(sourceTypeFilter === "ALL" ? "PROFILE" : sourceTypeFilter)
                }
                icon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                Nhập bài Facebook ngay
              </Button>
            )}
          </div>
        )}

        <ul className="divide-y divide-slate-100">
          {visible.map((post) => {
            const info = imported[post.id];
            const fresh = newCommentCount(post, info);
            const selling = looksLikeSellingPost(post);
            const checked = selected.has(post.id);
            // Cho phép chọn & quét lại TẤT CẢ 3 nguồn bài (Fanpage, Trang cá nhân, Nhóm Facebook)
            const disabled = false;
            return (
              <li key={post.id}>
                <label
                  className={`flex gap-3 px-4 py-3.5 transition ${
                    disabled ? "cursor-default opacity-60" : "cursor-pointer hover:bg-pink-50/40"
                  } ${checked ? "bg-pink-50/60" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggle(post.id)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#A50064]"
                  />
                  {post.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="hidden h-16 w-16 shrink-0 rounded-xl object-cover sm:block"
                    />
                  ) : (
                    <span className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400 sm:flex">
                      <FileText className="h-6 w-6" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-[#1A0512]">
                        {SOURCE_ICON[post.sourceType]}
                        {post.sourceName}
                      </span>
                      <span className="text-[#9CA3AF]">· {relativeTime(post.createdAt)}</span>
                      {selling && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-[#A50064]">
                          <Sparkles className="h-3 w-3" /> Bài bán hàng
                        </span>
                      )}
                      {post.sourceType === "GROUP" && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          qua tiện ích Chrome
                        </span>
                      )}
                      {post.permalink && (
                        <a
                          href={post.permalink}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1877F2] hover:underline"
                        >
                          Mở bài gốc <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-[#374151]">
                      {post.message}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5" /> {post.commentCount} bình luận
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" /> {post.reactionCount}
                      </span>
                      {info && (
                        <span className="font-semibold text-[#059669]">
                          Đã nhập · {info.orders} đơn
                          {fresh > 0 ? ` · ${fresh} bình luận mới` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className="text-sm text-[#4B5563]">
          Đã chọn <b className="text-[#1A0512]">{chosen.length} bài</b> ·{" "}
          {isLive ? "khoảng " : ""}
          <b className="text-[#1A0512]">{chosenComments} bình luận</b> cần lên đơn
        </span>
        <Button size="lg" disabled={chosen.length === 0} onClick={() => onImport(chosen)}>
          Tạo đơn từ {chosen.length || ""} bài viết
        </Button>
      </div>
    </div>
  );
}
