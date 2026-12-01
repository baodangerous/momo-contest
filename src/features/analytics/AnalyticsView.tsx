"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Lightbulb,
  MapPin,
  Megaphone,
  ShieldAlert,
  TrendingUp,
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
import { getFoodImageForText } from "@/features/delivery-map/map-locations";
import { formatVND } from "@/lib/core-engine";
import type { CustomerFlag, Order, OrderBatchSource } from "@/types/khop";

const COLOR = {
  series: "#A50064",
  seriesBright: "#D81174",
  seriesSoft: "#F3B8D8",
  orders: "#2563EB",
  bank: "#257DE0",
  cash: "#F47230",
  neutral: "#CBD5E1",
  grid: "#E5E7EB",
  axis: "#64748B",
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
  if (v === 0) return "0đ";
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${m.toFixed(m >= 10 ? 0 : 1).replace(".", ",")}tr`;
  }
  if (v >= 1000) return `${Math.round(v / 1000)}k`;
  return `${v}đ`;
}

function dayLabel(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

interface HourlyBucket {
  slot: string;
  orders: number;
  revenue: number;
}

function computeHourlyBuckets(orders: Order[], includeSampleBaseline: boolean): HourlyBucket[] {
  const slots: HourlyBucket[] = [
    { slot: "09–11h", orders: 0, revenue: 0 },
    { slot: "11–13h", orders: 0, revenue: 0 },
    { slot: "13–15h", orders: 0, revenue: 0 },
    { slot: "15–17h", orders: 0, revenue: 0 },
    { slot: "17–19h", orders: 0, revenue: 0 },
    { slot: "19–21h", orders: 0, revenue: 0 },
  ];

  // Thêm nền giờ cao điểm hợp lý ở chế độ Demo để biểu đồ khung giờ trực quan hơn
  if (includeSampleBaseline) {
    const baseOrders = [3, 9, 2, 5, 7, 2];
    const baseRev = [155_000, 485_000, 95_000, 210_000, 360_000, 110_000];
    slots.forEach((s, i) => {
      s.orders += baseOrders[i];
      s.revenue += baseRev[i];
    });
  }

  for (const o of orders) {
    if (o.status === "BOOMED") continue;
    let hour = new Date(o.createdAt).getHours();
    if (o.deliveryTime?.time) {
      const parsedH = Number(o.deliveryTime.time.split(":")[0]);
      if (!Number.isNaN(parsedH)) hour = parsedH;
    }
    const idx =
      hour < 11 ? 0 : hour < 13 ? 1 : hour < 15 ? 2 : hour < 17 ? 3 : hour < 19 ? 4 : 5;
    slots[idx].orders += 1;
    slots[idx].revenue += o.totalAmount;
  }

  return slots;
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
  const hourlyBuckets = useMemo(
    () => computeHourlyBuckets(orders, !isLiveMode),
    [orders, isLiveMode]
  );

  const t = a.today;
  const collectedPct = t.expected > 0 ? Math.round((t.collected / t.expected) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-[#1A0512]">
            <BarChart3 className="h-5 w-5 text-[#A50064]" />
            Báo cáo &amp; Phân tích kinh doanh
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {isLiveMode ? (
              <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                Dữ liệu thật — không trộn số liệu mẫu
              </span>
            ) : (
              <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                13 ngày trước là dữ liệu mẫu · Hôm nay cập nhật trực tiếp từ đơn hàng
              </span>
            )}
          </div>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label="Đã thu hôm nay"
          value={formatVND(t.collected)}
          sub={`${collectedPct}% dự thu ${formatVND(t.expected)}`}
          accent="success"
        />
        <StatTile
          label="Còn phải thu"
          value={formatVND(t.uncollected)}
          sub={`${t.unpaidOrders} đơn chưa trả / thiếu`}
          accent={t.uncollected > 0 ? "alert" : "default"}
        />
        <StatTile
          label="Đơn hôm nay"
          value={`${t.orders} đơn`}
          sub={`${t.booms} đơn bị bom`}
        />
        <StatTile
          label="Giá trị TB / đơn"
          value={formatVND(t.avgOrderValue)}
          sub="tính trên đơn không bom"
        />
        <StatTile
          label={isLiveMode ? "Dự thu hôm nay" : "TB doanh thu / ngày"}
          value={formatVND(isLiveMode ? t.expected : a.avgDailyRevenue)}
          sub={isLiveMode ? "tổng đơn không bom" : "trung bình 13 ngày trước"}
        />
        <StatTile
          label="Tỉ lệ bom hàng"
          value={`${(a.boomRate * 100).toFixed(1).replace(".", ",")}%`}
          sub={`${customerFlags.length} khách đang bị cảnh báo`}
          accent={a.boomRate >= 0.03 ? "alert" : "default"}
        />
      </div>

      {/* Row 1: 14-Day Chart (with Y-axis, X-axis, toggle Revenue/Orders, avg line) + Payment Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <RevenueChart data={a.history} avgDaily={a.avgDailyRevenue} />
        </Card>
        <Card className="lg:col-span-4">
          <PanelTitle
            icon={<Wallet className="h-4 w-4" />}
            title="Cơ cấu thanh toán hôm nay"
            subtitle="Tỉ trọng chuyển khoản, tiền mặt & chưa thu"
          />
          <PaymentDonut bank={t.bank} cash={t.cash} uncollected={t.uncollected} />
        </Card>
      </div>

      {/* Row 2: Hourly Orders Chart + Insights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <HourlyDistributionChart buckets={hourlyBuckets} />
        </Card>
        <Card className="lg:col-span-5">
          <PanelTitle
            icon={<Lightbulb className="h-4 w-4" />}
            title="Gợi ý tối ưu bán hàng"
            subtitle="Tự động phân tích từ đơn, giờ cao điểm & lịch sử bom"
          />
          {a.insights.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Chưa đủ dữ liệu để gợi ý.</p>
          ) : (
            <ul className="space-y-2.5">
              {a.insights.map((text) => (
                <li
                  key={text}
                  className="flex gap-2.5 rounded-xl border border-pink-100 bg-pink-50/40 px-3.5 py-2.5 text-xs leading-relaxed text-[#1A0512]"
                >
                  <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#A50064]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Row 3: Top Items & Delivery Zones with explicit X-axis scale + food thumbnails */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <PanelTitle
            icon={<UtensilsCrossed className="h-4 w-4" />}
            title="Món mang về nhiều doanh thu nhất"
            subtitle="Trục dọc: Tên món · Trục ngang: Doanh thu (VNĐ)"
          />
          <HorizontalAxisBars
            rows={a.topItems}
            empty="Chưa có đơn hôm nay"
            showFoodThumb
            xAxisLabel="Doanh thu theo món (VNĐ)"
          />
        </Card>
        <Card>
          <PanelTitle
            icon={<MapPin className="h-4 w-4" />}
            title="Doanh thu theo điểm giao"
            subtitle="Trục dọc: Tòa / Cổng nhận · Trục ngang: Doanh thu (VNĐ)"
          />
          <HorizontalAxisBars
            rows={a.zones}
            empty="Chưa có đơn hôm nay"
            barColor={COLOR.bank}
            xAxisLabel="Doanh thu theo điểm giao (VNĐ)"
          />
        </Card>
      </div>

      {/* Row 4: Post Performance */}
      <PostPerformance stats={postStats} onOpenBatch={onOpenBatch} onImportPosts={onImportPosts} />

      {/* Row 5: Top Customers & Risky Customers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <PanelTitle icon={<Users className="h-4 w-4" />} title="Khách đặt nhiều nhất hôm nay" />
          {a.customers.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Chưa có đơn.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] text-[#6B7280]">
                  <th className="pb-2 font-bold">Khách hàng</th>
                  <th className="pb-2 text-right font-bold">Số đơn</th>
                  <th className="pb-2 text-right font-bold">Tổng chi tiêu</th>
                </tr>
              </thead>
              <tbody>
                {a.customers.map((c) => (
                  <tr key={c.name} className="border-t border-slate-100">
                    <td className="py-2 font-bold text-[#1A0512]">
                      <span className="inline-flex items-center gap-1.5">
                        {c.name}
                        {c.flagged && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                            <ShieldAlert className="h-3 w-3" />
                            từng bom
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold text-[#4B5563]">{c.orders}</td>
                    <td className="py-2 text-right font-black text-[#A50064]">
                      {formatVND(c.spend)}
                    </td>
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
                  className="rounded-xl border border-red-200 bg-red-50/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#1A0512]">{f.displayName}</span>
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                      Bom {f.boomCount} lần · {dayLabel(f.lastBoomAt.slice(0, 10))}
                    </span>
                  </div>
                  <div className="mt-1 text-[#6B7280]">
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

function PanelTitle({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#1A0512]">
        <span className="text-[#A50064]">{icon}</span>
        {title}
      </div>
      {subtitle && <p className="mt-0.5 text-[11px] text-[#6B7280]">{subtitle}</p>}
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub: string;
  accent?: "default" | "alert" | "success";
}) {
  return (
    <div
      className={`rounded-2xl border px-3.5 py-3 shadow-2xs ${
        accent === "alert"
          ? "border-red-200 bg-red-50/70"
          : accent === "success"
            ? "border-emerald-200 bg-emerald-50/50"
            : "border-slate-200 bg-white"
      }`}
    >
      <div className="text-[11px] font-bold text-[#6B7280]">{label}</div>
      <div
        className={`mt-1 text-lg font-black tracking-tight ${
          accent === "alert"
            ? "text-[#B91C1C]"
            : accent === "success"
              ? "text-[#047857]"
              : "text-[#1A0512]"
        }`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[11px] font-medium text-[#6B7280]">{sub}</div>
    </div>
  );
}

function columnPath(x: number, yTop: number, w: number, h: number, rounded: boolean): string {
  if (h <= 0) return "";
  const r = rounded ? Math.min(5, h, w / 2) : 0;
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

/** Biểu đồ 14 ngày đầy đủ trục dọc (Y), trục ngang (X), đường trung bình, và chuyển đổi Doanh thu / Số đơn */
function RevenueChart({ data, avgDaily }: { data: DailyRevenue[]; avgDaily: number }) {
  const [metric, setMetric] = useState<"REVENUE" | "ORDERS">("REVENUE");
  const [hover, setHover] = useState<number | null>(null);

  const W = 760;
  const H = 290;
  const left = 68;
  const right = 24;
  const top = 26;
  const bottom = 52;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const band = plotW / Math.max(data.length, 1);
  const barW = Math.min(28, band * 0.56);

  const rawMax =
    metric === "REVENUE"
      ? Math.max(...data.map((d) => d.collected + d.uncollected), 100_000)
      : Math.max(...data.map((d) => d.orders), 5);

  const step =
    metric === "REVENUE"
      ? rawMax > 2_000_000
        ? 500_000
        : rawMax > 800_000
          ? 250_000
          : 100_000
      : rawMax > 25
        ? 10
        : 5;

  const yMax = Math.ceil((rawMax * 1.12) / step) * step;
  const tickCount = Math.max(2, Math.round(yMax / step));
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * step);
  const y = (v: number) => top + plotH - (v / yMax) * plotH;

  const avgOrders =
    data.length > 0 ? data.reduce((s, d) => s + d.orders, 0) / data.length : 0;
  const refValue = metric === "REVENUE" ? avgDaily : avgOrders;
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PanelTitle
          icon={<BarChart3 className="h-4 w-4" />}
          title={
            metric === "REVENUE"
              ? "Biểu đồ doanh thu 14 ngày gần nhất"
              : "Biểu đồ số lượng đơn hàng 14 ngày gần nhất"
          }
          subtitle={
            metric === "REVENUE"
              ? "Trục dọc: Doanh thu (VNĐ) · Trục ngang: Ngày bán"
              : "Trục dọc: Số đơn (đơn) · Trục ngang: Ngày bán"
          }
        />

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMetric("REVENUE")}
            className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
              metric === "REVENUE"
                ? "bg-[#A50064] text-white shadow-2xs"
                : "text-[#4B5563] hover:text-[#1A0512]"
            }`}
          >
            Doanh thu (VNĐ)
          </button>
          <button
            type="button"
            onClick={() => setMetric("ORDERS")}
            className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
              metric === "ORDERS"
                ? "bg-[#2563EB] text-white shadow-2xs"
                : "text-[#4B5563] hover:text-[#1A0512]"
            }`}
          >
            Số đơn hàng
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mb-2 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-[#4B5563]">
        {metric === "REVENUE" ? (
          <>
            <LegendSwatch color={COLOR.series} label="Đã thu (VNĐ)" />
            <LegendSwatch color={COLOR.seriesSoft} label="Chưa thu (hôm nay)" />
          </>
        ) : (
          <LegendSwatch color={COLOR.orders} label="Tổng số đơn / ngày" />
        )}
        <span className="inline-flex items-center gap-1.5 text-[#6B7280]">
          <span className="inline-block w-4 border-t-2 border-dashed border-amber-500" />
          Trung bình:{" "}
          <b className="text-[#1A0512]">
            {metric === "REVENUE"
              ? shortMoney(Math.round(refValue))
              : `${refValue.toFixed(1).replace(".", ",")} đơn/ngày`}
          </b>
        </span>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[540px] h-auto"
          role="img"
          aria-label="Biểu đồ doanh thu và số đơn 14 ngày"
          onMouseLeave={() => setHover(null)}
        >
          {/* Y-Axis Title (Trục dọc) */}
          <text
            x={16}
            y={top + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill={COLOR.inkSoft}
            transform={`rotate(-90 16 ${top + plotH / 2})`}
          >
            {metric === "REVENUE" ? "Doanh thu (VNĐ)" : "Số đơn (đơn)"}
          </text>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {ticks.map((tv) => (
            <g key={tv}>
              <line
                x1={left}
                x2={W - right}
                y1={y(tv)}
                y2={y(tv)}
                stroke={tv === 0 ? COLOR.axis : COLOR.grid}
                strokeDasharray={tv === 0 ? undefined : "4 4"}
              />
              <text
                x={left - 8}
                y={y(tv) + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill={COLOR.inkSoft}
              >
                {metric === "REVENUE" ? shortMoney(tv) : tv}
              </text>
            </g>
          ))}

          {/* Y-Axis Line */}
          <line x1={left} x2={left} y1={top} y2={y(0)} stroke={COLOR.axis} />

          {/* Average Reference Line */}
          {refValue > 0 && refValue <= yMax && (
            <g>
              <line
                x1={left}
                x2={W - right}
                y1={y(refValue)}
                y2={y(refValue)}
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <rect
                x={W - right - 74}
                y={y(refValue) - 18}
                width={74}
                height={16}
                rx={4}
                fill="#FFFBEB"
                stroke="#FCD34D"
              />
              <text
                x={W - right - 37}
                y={y(refValue) - 7}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#B45309"
              >
                TB {metric === "REVENUE" ? shortMoney(Math.round(refValue)) : refValue.toFixed(1)}
              </text>
            </g>
          )}

          {/* Data Columns */}
          {data.map((d, i) => {
            const cx = left + band * i + band / 2;
            const x = cx - barW / 2;
            const faded = hover !== null && hover !== i;
            const isHovered = hover === i;

            if (metric === "ORDERS") {
              const hOrders = (d.orders / yMax) * plotH;
              return (
                <g key={d.date} opacity={faded ? 0.45 : 1}>
                  <path
                    d={columnPath(x, y(d.orders), barW, hOrders, true)}
                    fill={d.isToday ? "#1D4ED8" : COLOR.orders}
                  />
                  {(isHovered || d.isToday || i % 2 === 0) && d.orders > 0 && (
                    <text
                      x={cx}
                      y={y(d.orders) - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={d.isToday ? "#1D4ED8" : COLOR.ink}
                    >
                      {d.orders}
                    </text>
                  )}
                  <text
                    x={cx}
                    y={H - 26}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={d.isToday ? 800 : 500}
                    fill={d.isToday ? "#1D4ED8" : COLOR.inkSoft}
                  >
                    {d.isToday ? "Hôm nay" : dayLabel(d.date)}
                  </text>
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
            }

            const total = d.collected + d.uncollected;
            const hCollected = (d.collected / yMax) * plotH;
            const hUncollected = (d.uncollected / yMax) * plotH;
            const gap = hCollected > 0 && hUncollected > 0 ? 2 : 0;
            const topY = y(total);

            return (
              <g key={d.date} opacity={faded ? 0.45 : 1}>
                <path
                  d={columnPath(x, y(d.collected), barW, hCollected, hUncollected === 0)}
                  fill={d.isToday ? COLOR.seriesBright : COLOR.series}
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
                {(isHovered || d.isToday) && total > 0 && (
                  <text
                    x={cx}
                    y={topY - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill={COLOR.series}
                  >
                    {shortMoney(total)}
                  </text>
                )}
                <text
                  x={cx}
                  y={H - 26}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={d.isToday ? 800 : 500}
                  fill={d.isToday ? COLOR.series : COLOR.inkSoft}
                >
                  {d.isToday ? "Hôm nay" : dayLabel(d.date)}
                </text>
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

          {/* X-Axis Title (Trục ngang) */}
          <text
            x={left + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill={COLOR.inkSoft}
          >
            Ngày bán (DD/MM)
          </text>
        </svg>

        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[165px] -translate-x-1/2 rounded-xl border border-pink-200 bg-white px-3 py-2 text-[11px] shadow-lg"
            style={{
              left: `${Math.min(84, Math.max(16, ((left + band * hover + band / 2) / W) * 100))}%`,
            }}
          >
            <div className="font-extrabold text-[#1A0512]">
              {hovered.isToday ? "Hôm nay" : `Ngày ${dayLabel(hovered.date)}`}
              {hovered.isSample && (
                <span className="ml-1 font-normal text-[#9CA3AF]">(mẫu)</span>
              )}
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span className="text-[#6B7280]">Đã thu</span>
              <b className="text-[#A50064]">{formatVND(hovered.collected)}</b>
            </div>
            {hovered.uncollected > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280]">Chưa thu</span>
                <b>{formatVND(hovered.uncollected)}</b>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Số đơn</span>
              <b>{hovered.orders} đơn</b>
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

/** Biểu đồ khung giờ đặt đơn trong ngày (đủ trục dọc Số đơn + trục ngang Khung giờ) */
function HourlyDistributionChart({ buckets }: { buckets: HourlyBucket[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = 560;
  const H = 240;
  const left = 54;
  const right = 18;
  const top = 26;
  const bottom = 48;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const band = plotW / buckets.length;
  const barW = Math.min(40, band * 0.52);

  const maxOrders = Math.max(...buckets.map((b) => b.orders), 4);
  const step = maxOrders > 12 ? 4 : 2;
  const yMax = Math.ceil((maxOrders * 1.15) / step) * step;
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => top + plotH - (v / yMax) * plotH;

  const peak = buckets.reduce((best, cur) => (cur.orders > best.orders ? cur : best), buckets[0]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <PanelTitle
          icon={<Clock className="h-4 w-4" />}
          title="Phân bổ đơn hàng theo khung giờ"
          subtitle="Trục dọc: Số đơn (đơn) · Trục ngang: Khung giờ trong ngày"
        />
        {peak && peak.orders > 0 && (
          <span className="rounded-full bg-pink-50 border border-pink-200 px-2.5 py-1 text-[11px] font-bold text-[#A50064]">
            Cao điểm: {peak.slot} ({peak.orders} đơn)
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="img"
        aria-label="Phân bổ số đơn theo khung giờ"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <text
          x={14}
          y={top + plotH / 2}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={COLOR.inkSoft}
          transform={`rotate(-90 14 ${top + plotH / 2})`}
        >
          Số đơn (đơn)
        </text>

        {ticks.map((tv) => (
          <g key={tv}>
            <line
              x1={left}
              x2={W - right}
              y1={y(tv)}
              y2={y(tv)}
              stroke={tv === 0 ? COLOR.axis : COLOR.grid}
              strokeDasharray={tv === 0 ? undefined : "4 4"}
            />
            <text
              x={left - 8}
              y={y(tv) + 4}
              textAnchor="end"
              fontSize="11"
              fontWeight="600"
              fill={COLOR.inkSoft}
            >
              {tv}
            </text>
          </g>
        ))}

        <line x1={left} x2={left} y1={top} y2={y(0)} stroke={COLOR.axis} />

        {buckets.map((b, i) => {
          const cx = left + band * i + band / 2;
          const x = cx - barW / 2;
          const h = (b.orders / yMax) * plotH;
          const isPeak = b.slot === peak?.slot && b.orders > 0;
          const isHover = hoverIdx === i;
          return (
            <g
              key={b.slot}
              opacity={hoverIdx !== null && !isHover ? 0.5 : 1}
              onMouseEnter={() => setHoverIdx(i)}
            >
              <path
                d={columnPath(x, y(b.orders), barW, h, true)}
                fill={isPeak ? COLOR.series : "#60A5FA"}
              />
              <text
                x={cx}
                y={y(b.orders) - 6}
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill={isPeak ? COLOR.series : COLOR.ink}
              >
                {b.orders}
              </text>
              <text
                x={cx}
                y={H - 24}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isPeak ? 800 : 600}
                fill={isPeak ? COLOR.series : COLOR.inkSoft}
              >
                {b.slot}
              </text>
              <rect
                x={left + band * i}
                y={top}
                width={band}
                height={plotH}
                fill="transparent"
              />
            </g>
          );
        })}

        <text
          x={left + plotW / 2}
          y={H - 5}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={COLOR.inkSoft}
        >
          Khung giờ giao / đặt đơn
        </text>
      </svg>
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

/** Biểu đồ Donut cơ cấu thanh toán rõ ràng, trực quan */
function PaymentDonut({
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
    { key: "bank", label: "Chuyển khoản (VietQR)", value: bank, color: COLOR.bank },
    { key: "cash", label: "Tiền mặt", value: cash, color: COLOR.cash },
    { key: "none", label: "Chưa thu", value: uncollected, color: COLOR.neutral },
  ];

  if (total === 0) {
    return <p className="text-xs text-[#6B7280]">Chưa có đơn hôm nay.</p>;
  }

  const r = 56;
  const C = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 156 156" className="h-40 w-40 -rotate-90">
          <circle cx="78" cy="78" r={r} fill="none" stroke="#F1F5F9" strokeWidth="20" />
          {parts
            .filter((p) => p.value > 0)
            .map((p) => {
              const frac = p.value / total;
              const dash = frac * C;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={p.key}
                  cx="78"
                  cy="78"
                  r={r}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="20"
                  strokeDasharray={`${Math.max(0, dash - 2)} ${C}`}
                  strokeDashoffset={-currentOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
            Tổng dự thu
          </span>
          <span className="text-sm font-black text-[#1A0512]">{shortMoney(total)}</span>
        </div>
      </div>

      <ul className="mt-3 w-full space-y-2 border-t border-slate-100 pt-3">
        {parts.map((p) => {
          const share = Math.round((p.value / total) * 100);
          return (
            <li key={p.key} className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-[#1A0512]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                {p.label}
              </span>
              <span className="shrink-0">
                <b className="text-[#1A0512]">{formatVND(p.value)}</b>
                <span className="ml-1.5 inline-block w-9 text-right font-bold text-[#6B7280]">
                  {share}%
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Biểu đồ thanh ngang có thang đo trục ngang (X-axis ticks & gridlines) + ảnh món ăn */
function HorizontalAxisBars({
  rows,
  empty,
  barColor = COLOR.series,
  showFoodThumb = false,
  xAxisLabel,
}: {
  rows: RankedRow[];
  empty: string;
  barColor?: string;
  showFoodThumb?: boolean;
  xAxisLabel: string;
}) {
  if (rows.length === 0) return <p className="text-xs text-[#6B7280]">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const sum = rows.reduce((s, r) => s + r.value, 0) || 1;
  const ticks = [0, Math.round(max * 0.5), max];

  return (
    <div>
      <div className="relative space-y-3">
        {/* Vertical reference lines at 0%, 50%, 100% */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex justify-between"
        >
          <span className="h-full border-l border-slate-200/80" />
          <span className="h-full border-l border-dashed border-slate-200/80" />
          <span className="h-full border-l border-dashed border-slate-200/80" />
        </div>

        {rows.map((r, idx) => {
          const widthPct = Math.max(4, (r.value / max) * 100);
          const sharePct = Math.round((r.value / sum) * 100);
          return (
            <div key={r.label} className="relative z-10">
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-black text-[#4B5563]">
                    #{idx + 1}
                  </span>
                  {showFoodThumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getFoodImageForText(r.label)}
                      alt=""
                      className="h-6 w-6 shrink-0 rounded-md object-cover border border-slate-200"
                    />
                  )}
                  <span className="truncate font-bold text-[#1A0512]">{r.label}</span>
                  <span className="shrink-0 text-[11px] text-[#6B7280]">({r.detail})</span>
                </span>
                <span className="shrink-0">
                  <b className="text-[#1A0512]">{formatVND(r.value)}</b>
                  <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#4B5563]">
                    {sharePct}%
                  </span>
                </span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-r-md bg-slate-100/80">
                <div
                  className="h-full rounded-r-md transition-all duration-500"
                  style={{ width: `${widthPct}%`, background: barColor }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Explicit X-Axis scale */}
      <div className="mt-2.5 border-t border-slate-300 pt-1.5">
        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#6B7280]">
          {ticks.map((tv, i) => (
            <span key={i}>{shortMoney(tv)}</span>
          ))}
        </div>
        <div className="mt-1 text-center text-[11px] font-bold text-[#6B7280]">
          {xAxisLabel}
        </div>
      </div>
    </div>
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
        <PanelTitle
          icon={<Megaphone className="h-4 w-4" />}
          title="Hiệu quả nơi đăng bán (nhóm / Fanpage)"
          subtitle="So sánh doanh thu, số đơn/bài và tỉ lệ chốt đơn theo từng kênh"
        />
        {onImportPosts && (
          <button
            type="button"
            onClick={onImportPosts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1.5 text-xs font-bold text-[#A50064] hover:bg-pink-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Chọn thêm bài viết
          </button>
        )}
      </div>

      {stats.posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-[#6B7280]">
          Chưa có đơn từ bài viết — khi bình luận mới tự động đồng bộ về, báo cáo kênh sẽ hiện ở đây.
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
                Theo nơi đăng (Trục ngang: Doanh thu VNĐ)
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
                        <span className="truncate font-bold text-[#1A0512]">{src.sourceName}</span>
                      </span>
                      <b className="shrink-0 text-[#A50064]">{formatVND(src.revenue)}</b>
                    </div>
                    <div className="h-3.5 w-full rounded-r-[4px] bg-slate-100">
                      <div
                        className="h-full rounded-r-[4px]"
                        style={{
                          width: `${Math.max(3, (src.revenue / maxRevenue) * 100)}%`,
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
                Chi tiết từng bài viết
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] text-[#6B7280]">
                      <th className="pb-2 font-bold">Bài viết</th>
                      <th className="pb-2 text-right font-bold">Bình luận</th>
                      <th className="pb-2 text-right font-bold">Đơn</th>
                      <th className="pb-2 pl-3 font-bold" title="Số đơn / số bình luận">
                        Tỉ lệ chốt
                      </th>
                      <th className="pb-2 text-right font-bold">Doanh thu</th>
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
                            <span className="truncate font-bold text-[#1A0512]">{p.title}</span>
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
                            <span className="h-2 w-12 overflow-hidden rounded-full bg-slate-100">
                              <span
                                className="block h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, p.conversion * 100)}%`,
                                  background: COLOR.series,
                                }}
                              />
                            </span>
                            <span className="font-bold text-[#1A0512]">{pct(p.conversion)}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right font-black text-[#A50064]">
                          {formatVND(p.revenue)}
                        </td>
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
