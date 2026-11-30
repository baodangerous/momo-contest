"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  Download,
  FileText,
  Lightbulb,
  MapPin,
  Megaphone,
  ShieldAlert,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import {
  computeAnalytics,
  computePostAnalytics,
  type DailyRevenue,
  type PostAnalytics,
  type RankedRow,
} from "@/lib/analytics";
import { relativeTime } from "@/features/connect/utils";
import { formatVND } from "@/lib/core-engine";
import type { CustomerFlag, Order, OrderBatchSource } from "@/types/khop";

// Màu theo vai trò (đã chạy validate_palette: 2 màu phân loại đạt các ngưỡng CVD).
const COLOR = {
  series: "#A50064", // một chuỗi: doanh thu
  seriesSoft: "#E7B3D1", // phần chưa thu của hôm nay (cùng sắc, nhạt hơn)
  bank: "#257de0", // phân loại 1: chuyển khoản
  cash: "#f47230", // phân loại 2: tiền mặt
  neutral: "#CBD5E1", // chưa thu (không phải một phân loại)
  grid: "#EEF0F3",
  axis: "#9CA3AF",
  ink: "#1A0512",
  inkSoft: "#6B7280",
};

interface AnalyticsViewProps {
  orders: Order[];
  customerFlags: CustomerFlag[];
  batchSources?: Record<string, OrderBatchSource>;
  isLiveMode?: boolean;
  onOpenBatch?: (batchId: string) => void;
  onImportPosts?: () => void;
}

function shortMoney(v: number): string {
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${m.toFixed(m >= 10 ? 0 : 1).replace(".", ",")}tr`;
  }
  if (v >= 1000) return `${Math.round(v / 1000)}k`;
  return String(v);
}

function dayLabel(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function AnalyticsView({
  orders,
  customerFlags,
  batchSources = {},
  isLiveMode = false,
  onOpenBatch,
  onImportPosts,
}: AnalyticsViewProps) {
  const a = useMemo(
    () =>
      computeAnalytics(orders, customerFlags, new Date(), {
        includeSampleHistory: !isLiveMode,
      }),
    [orders, customerFlags, isLiveMode]
  );
  const postStats = useMemo(
    () => computePostAnalytics(orders, batchSources),
    [orders, batchSources]
  );
  const t = a.today;
  const collectedPct = t.expected > 0 ? Math.round((t.collected / t.expected) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#1A0512]">
            <BarChart3 className="h-5 w-5 text-[#A50064]" />
            Phân tích kinh doanh
          </h2>
          {isLiveMode ? (
            <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Dữ liệu thật — không trộn số liệu mẫu
            </span>
          ) : (
            <span className="mt-1 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
              13 ngày trước là dữ liệu mẫu
            </span>
          )}
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label="Đã thu hôm nay"
          value={formatVND(t.collected)}
          sub={`${collectedPct}% dự thu ${formatVND(t.expected)}`}
        />
        <StatTile
          label="Còn phải thu"
          value={formatVND(t.uncollected)}
          sub={`${t.unpaidOrders} đơn chưa trả / thiếu`}
          tone={t.uncollected > 0 ? "alert" : "default"}
        />
        <StatTile label="Đơn hôm nay" value={String(t.orders)} sub={`${t.booms} đơn bị bom`} />
        <StatTile
          label="Giá trị TB / đơn"
          value={formatVND(t.avgOrderValue)}
          sub="tính trên đơn không bom"
        />
        <StatTile
          label={isLiveMode ? "Dự thu hôm nay" : "TB doanh thu / ngày"}
          value={formatVND(isLiveMode ? t.expected : a.avgDailyRevenue)}
          sub={isLiveMode ? "tổng đơn không bom" : "13 ngày trước (mẫu)"}
        />
        <StatTile
          label="Tỉ lệ bom hàng"
          value={`${(a.boomRate * 100).toFixed(1).replace(".", ",")}%`}
          sub={`${customerFlags.length} khách đang bị cảnh báo`}
          tone={a.boomRate >= 0.03 ? "alert" : "default"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <PanelTitle icon={<BarChart3 className="h-4 w-4" />} title="Doanh thu 14 ngày" />
          <RevenueChart data={a.history} />
        </Card>
        <Card className="lg:col-span-4">
          <PanelTitle icon={<Wallet className="h-4 w-4" />} title="Hôm nay khách trả bằng gì" />
          <PaymentMix bank={t.bank} cash={t.cash} uncollected={t.uncollected} />
        </Card>
      </div>

      <PostPerformance stats={postStats} onOpenBatch={onOpenBatch} onImportPosts={onImportPosts} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <PanelTitle
            icon={<UtensilsCrossed className="h-4 w-4" />}
            title="Món mang về nhiều tiền nhất"
          />
          <RankedBars rows={a.topItems} empty="Chưa có đơn hôm nay" />
        </Card>
        <Card className="lg:col-span-4">
          <PanelTitle icon={<MapPin className="h-4 w-4" />} title="Doanh thu theo điểm nhận" />
          <RankedBars rows={a.zones} empty="Chưa có đơn hôm nay" />
        </Card>
        <Card className="lg:col-span-4">
          <PanelTitle icon={<Lightbulb className="h-4 w-4" />} title="Gợi ý điều chỉnh" />
          {a.insights.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Chưa đủ dữ liệu để gợi ý.</p>
          ) : (
            <ul className="space-y-2">
              {a.insights.map((text) => (
                <li
                  key={text}
                  className="flex gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs leading-relaxed text-[#1A0512]"
                >
                  <span className="mt-0.5 text-[#A50064]">•</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <PanelTitle icon={<Users className="h-4 w-4" />} title="Khách đặt nhiều nhất hôm nay" />
          {a.customers.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Chưa có đơn.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] text-[#6B7280]">
                  <th className="pb-1.5 font-semibold">Khách</th>
                  <th className="pb-1.5 text-right font-semibold">Số đơn</th>
                  <th className="pb-1.5 text-right font-semibold">Chi tiêu</th>
                </tr>
              </thead>
              <tbody>
                {a.customers.map((c) => (
                  <tr key={c.name} className="border-t border-slate-100">
                    <td className="py-1.5 font-semibold text-[#1A0512]">
                      <span className="inline-flex items-center gap-1">
                        {c.name}
                        {c.flagged && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                            <ShieldAlert className="h-3 w-3" />
                            từng bom
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-1.5 text-right">{c.orders}</td>
                    <td className="py-1.5 text-right font-bold">{formatVND(c.spend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <PanelTitle
            icon={<AlertTriangle className="h-4 w-4" />}
            title="Khách cần lưu ý (từng bom hàng)"
          />
          {customerFlags.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Chưa có khách nào bị đánh dấu bom hàng.</p>
          ) : (
            <ul className="space-y-2">
              {customerFlags.map((f) => (
                <li
                  key={f.customerKey}
                  className="rounded-xl border border-red-200 bg-red-50/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1A0512]">{f.displayName}</span>
                    <span className="font-bold text-[#B91C1C]">
                      Bom {f.boomCount} lần · {dayLabel(f.lastBoomAt.slice(0, 10))}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[#6B7280]">
                    {f.note ? `Lưu ý: ${f.note}` : "Chưa có lưu ý"}
                    {f.lastOrderCode && ` · đơn gần nhất ${f.lastOrderCode}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function PanelTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#1A0512]">
      <span className="text-[#A50064]">{icon}</span>
      {title}
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "default" | "alert";
}) {
  return (
    <div
      className={`rounded-2xl border px-3.5 py-3 ${
        tone === "alert" ? "border-red-200 bg-red-50/60" : "border-slate-200 bg-white"
      }`}
    >
      <div className="text-[11px] font-semibold text-[#6B7280]">{label}</div>
      <div
        className={`mt-1 text-lg font-black tracking-tight ${
          tone === "alert" ? "text-[#B91C1C]" : "text-[#1A0512]"
        }`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-[#6B7280]">{sub}</div>
    </div>
  );
}

/** Cột dữ liệu: bo 4px ở đầu dữ liệu, vuông ở đường nền */
function columnPath(x: number, yTop: number, w: number, h: number, rounded: boolean): string {
  if (h <= 0) return "";
  const r = rounded ? Math.min(4, h, w / 2) : 0;
  const yBottom = yTop + h;
  return [
    `M${x} ${yBottom}`,
    `V${yTop + r}`,
    r ? `Q${x} ${yTop} ${x + r} ${yTop}` : "",
    `H${x + w - r}`,
    r ? `Q${x + w} ${yTop} ${x + w} ${yTop + r}` : "",
    `V${yBottom}`,
    "Z",
  ].join(" ");
}

function RevenueChart({ data }: { data: DailyRevenue[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 240;
  const left = 48;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const plotH = H - top - bottom;
  const band = (W - left - right) / data.length;
  const barW = Math.min(24, band * 0.55);
  const rawMax = Math.max(...data.map((d) => d.collected + d.uncollected), 1);
  const step = rawMax > 2_000_000 ? 1_000_000 : 500_000;
  const yMax = Math.ceil(rawMax / step) * step;
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const y = (v: number) => top + plotH - (v / yMax) * plotH;

  const hovered = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] text-[#4B5563]">
        <LegendSwatch color={COLOR.series} label="Đã thu" />
        <LegendSwatch color={COLOR.seriesSoft} label="Chưa thu (hôm nay)" />
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto"
          role="img"
          aria-label="Doanh thu đã thu theo ngày trong 14 ngày"
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((tv) => (
            <g key={tv}>
              <line x1={left} x2={W - right} y1={y(tv)} y2={y(tv)} stroke={COLOR.grid} />
              <text
                x={left - 8}
                y={y(tv) + 4}
                textAnchor="end"
                fontSize="11"
                fill={COLOR.inkSoft}
              >
                {shortMoney(tv)}
              </text>
            </g>
          ))}
          <line x1={left} x2={W - right} y1={y(0)} y2={y(0)} stroke={COLOR.axis} />

          {data.map((d, i) => {
            const cx = left + band * i + band / 2;
            const x = cx - barW / 2;
            const hCollected = (d.collected / yMax) * plotH;
            const hUncollected = (d.uncollected / yMax) * plotH;
            const gap = hCollected > 0 && hUncollected > 0 ? 2 : 0;
            const faded = hover !== null && hover !== i;
            const showLabel = d.isToday || i % 2 === 0;
            return (
              <g key={d.date} opacity={faded ? 0.45 : 1}>
                <path
                  d={columnPath(x, y(d.collected), barW, hCollected, hUncollected === 0)}
                  fill={COLOR.series}
                />
                {hUncollected > 0 && (
                  <path
                    d={columnPath(
                      x,
                      y(d.collected) - gap - hUncollected,
                      barW,
                      hUncollected,
                      true
                    )}
                    fill={COLOR.seriesSoft}
                  />
                )}
                {showLabel && (
                  <text
                    x={cx}
                    y={H - 9}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={d.isToday ? 700 : 400}
                    fill={d.isToday ? COLOR.ink : COLOR.inkSoft}
                  >
                    {d.isToday ? "Hôm nay" : dayLabel(d.date)}
                  </text>
                )}
                {/* Vùng hover rộng hơn cột */}
                <rect
                  x={left + band * i}
                  y={top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>

        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-[150px] -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] shadow-md"
            style={{
              left: `${((left + band * hover + band / 2) / W) * 100}%`,
            }}
          >
            <div className="font-bold text-[#1A0512]">
              {hovered.isToday ? "Hôm nay" : dayLabel(hovered.date)}
              {hovered.isSample && (
                <span className="ml-1 font-normal text-[#9CA3AF]">(mẫu)</span>
              )}
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span className="text-[#6B7280]">Đã thu</span>
              <b>{formatVND(hovered.collected)}</b>
            </div>
            {hovered.isToday && (
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280]">Chưa thu</span>
                <b>{formatVND(hovered.uncollected)}</b>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Số đơn</span>
              <b>{hovered.orders}</b>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Bom hàng</span>
              <b>{hovered.booms}</b>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

function PaymentMix({
  bank,
  cash,
  uncollected,
}: {
  bank: number;
  cash: number;
  uncollected: number;
}) {
  const total = bank + cash + uncollected;
  const parts = [
    { key: "bank", label: "Chuyển khoản", value: bank, color: COLOR.bank },
    { key: "cash", label: "Tiền mặt", value: cash, color: COLOR.cash },
    { key: "none", label: "Chưa thu", value: uncollected, color: COLOR.neutral },
  ];

  if (total === 0) {
    return <p className="text-xs text-[#6B7280]">Chưa có đơn hôm nay.</p>;
  }

  return (
    <div>
      <div
        className="flex h-7 w-full gap-[2px]"
        role="img"
        aria-label={parts
          .map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`)
          .join(", ")}
      >
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div
              key={p.key}
              className="h-full rounded-[4px]"
              style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
              title={`${p.label}: ${formatVND(p.value)}`}
            />
          ))}
      </div>
      <ul className="mt-4 space-y-2">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 text-[#1A0512]">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
              {p.label}
            </span>
            <span>
              <b className="text-[#1A0512]">{formatVND(p.value)}</b>
              <span className="ml-1.5 text-[#6B7280]">
                {Math.round((p.value / total) * 100)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RankedBars({ rows, empty }: { rows: RankedRow[]; empty: string }) {
  if (rows.length === 0) return <p className="text-xs text-[#6B7280]">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${formatVND(r.value)} · ${r.detail}`}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-[#1A0512]">{r.label}</span>
            <span className="shrink-0">
              <b className="text-[#1A0512]">{formatVND(r.value)}</b>
              <span className="ml-1 text-[11px] text-[#6B7280]">{r.detail}</span>
            </span>
          </div>
          <div className="h-3.5 w-full">
            <div
              className="h-full rounded-r-[4px]"
              style={{ width: `${(r.value / max) * 100}%`, background: COLOR.series }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const SOURCE_TYPE_LABEL: Record<OrderBatchSource["sourceType"], string> = {
  GROUP: "Nhóm",
  PAGE: "Trang",
  PROFILE: "Cá nhân",
  COMMUNITY: "Tin Ting",
};

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function PostPerformance({
  stats,
  onOpenBatch,
  onImportPosts,
}: {
  stats: PostAnalytics;
  onOpenBatch?: (batchId: string) => void;
  onImportPosts?: () => void;
}) {
  const maxRevenue = Math.max(...stats.sources.map((s) => s.revenue), 1);
  const shownPosts = stats.posts.slice(0, 8);

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PanelTitle icon={<Megaphone className="h-4 w-4" />} title="Đăng bán ở đâu ra nhiều đơn" />
        {onImportPosts && (
          <button
            type="button"
            onClick={onImportPosts}
            className="-mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-[#A50064] hover:bg-pink-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Nhập thêm bài
          </button>
        )}
      </div>

      {stats.posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-[#6B7280]">
          Chưa có đơn từ bài viết
        </div>
      ) : (
        <>
          {stats.insights.length > 0 && (
            <ul className="mb-4 grid gap-2 md:grid-cols-2">
              {stats.insights.slice(0, 4).map((text) => (
                <li
                  key={text}
                  className="flex gap-2 rounded-xl bg-pink-50/60 px-3 py-2 text-xs leading-relaxed text-[#1A0512]"
                >
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A50064]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="lg:col-span-5">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#6B7280]">
                Theo nơi đăng
              </h4>
              <ul className="space-y-3">
                {stats.sources.map((src) => (
                  <li
                    key={src.sourceName}
                    title={`${src.sourceName}: ${formatVND(src.revenue)} · ${src.orders} đơn · ${src.posts} bài`}
                  >
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#4B5563]">
                          {SOURCE_TYPE_LABEL[src.sourceType]}
                        </span>
                        <span className="truncate font-semibold text-[#1A0512]">{src.sourceName}</span>
                      </span>
                      <b className="shrink-0 text-[#1A0512]">{formatVND(src.revenue)}</b>
                    </div>
                    <div className="h-3 w-full rounded-r-[4px] bg-slate-50">
                      <div
                        className="h-full rounded-r-[4px]"
                        style={{
                          width: `${Math.max(2, (src.revenue / maxRevenue) * 100)}%`,
                          background: COLOR.series,
                        }}
                      />
                    </div>
                    <div className="mt-1 text-[11px] text-[#6B7280]">
                      {src.orders} đơn · {src.posts} bài ·{" "}
                      <b className="text-[#1A0512]">{src.ordersPerPost.toFixed(1).replace(".", ",")}</b> đơn/bài · chốt{" "}
                      <b className="text-[#1A0512]">{pct(src.conversion)}</b>
                      {src.booms > 0 && <span className="text-[#B91C1C]"> · {src.booms} bom</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="min-w-0 lg:col-span-7">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#6B7280]">
                Từng bài viết
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-xs">
                  <thead>
                    <tr className="text-left text-[11px] text-[#6B7280]">
                      <th className="pb-1.5 font-semibold">Bài viết</th>
                      <th className="pb-1.5 text-right font-semibold">Bình luận</th>
                      <th className="pb-1.5 text-right font-semibold">Đơn</th>
                      <th className="pb-1.5 pl-3 font-semibold" title="Số đơn / số bình luận">
                        Tỉ lệ chốt
                      </th>
                      <th className="pb-1.5 text-right font-semibold">Doanh thu</th>
                      <th className="w-5" />
                    </tr>
                  </thead>
                  <tbody>
                    {shownPosts.map((p) => (
                      <tr
                        key={p.batchId}
                        onClick={() => onOpenBatch?.(p.batchId)}
                        className={`border-t border-slate-100 ${
                          onOpenBatch ? "cursor-pointer hover:bg-pink-50/40" : ""
                        }`}
                      >
                        <td className="max-w-[240px] py-2 pr-2">
                          <div className="flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                            <span className="truncate font-semibold text-[#1A0512]">{p.title}</span>
                          </div>
                          <div className="truncate pl-5 text-[11px] text-[#6B7280]">
                            {p.sourceName}
                            {p.postedAt ? ` · ${relativeTime(p.postedAt)}` : ""}
                          </div>
                        </td>
                        <td className="py-2 text-right text-[#4B5563]">{p.comments}</td>
                        <td className="py-2 text-right font-bold text-[#1A0512]">
                          {p.orders}
                          {p.booms > 0 && (
                            <span className="ml-1 font-semibold text-[#B91C1C]">+{p.booms} bom</span>
                          )}
                        </td>
                        <td className="py-2 pl-3">
                          <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-100">
                              <span
                                className="block h-full rounded-full"
                                style={{ width: `${Math.min(100, p.conversion * 100)}%`, background: COLOR.series }}
                              />
                            </span>
                            <span className="font-semibold text-[#1A0512]">{pct(p.conversion)}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right font-bold text-[#1A0512]">{formatVND(p.revenue)}</td>
                        <td className="py-2 text-right text-[#CBD5E1]">
                          {onOpenBatch && <ChevronRight className="ml-auto h-4 w-4" />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {stats.posts.length > shownPosts.length && (
                <p className="mt-2 text-[11px] text-[#9CA3AF]">
                  +{stats.posts.length - shownPosts.length} bài khác
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </Card>
  );
}
