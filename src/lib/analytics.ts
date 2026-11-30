import { formatVND, normalizeCustomerKey } from "@/lib/core-engine";
import type { CustomerFlag, Order, OrderBatchSource } from "@/types/khop";

export interface DailyRevenue {
  date: string; // YYYY-MM-DD
  collected: number; // Đã thu (chuyển khoản + tiền mặt)
  uncollected: number; // Còn phải thu (chỉ có ở ngày hôm nay)
  orders: number;
  booms: number;
  isToday: boolean;
  isSample: boolean; // true = dữ liệu mẫu để demo xu hướng
}

export interface RankedRow {
  label: string;
  value: number;
  detail: string;
}

export interface CustomerRow {
  name: string;
  orders: number;
  spend: number;
  flagged: boolean;
}

export interface BusinessAnalytics {
  today: {
    expected: number;
    collected: number;
    bank: number;
    cash: number;
    uncollected: number;
    orders: number;
    unpaidOrders: number;
    avgOrderValue: number;
    booms: number;
    riskyOrders: number;
    lowConfidenceOrders: number;
  };
  history: DailyRevenue[];
  avgDailyRevenue: number; // trung bình các ngày trước hôm nay
  boomRate: number; // tỉ lệ bom trên toàn kỳ
  topItems: RankedRow[];
  zones: RankedRow[];
  customers: CustomerRow[];
  insights: string[];
}

function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** PRNG cố định theo chuỗi ngày, để dữ liệu mẫu giống nhau mỗi lần mở */
function seeded(seedText: string): () => number {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * 13 ngày trước hôm nay: dữ liệu mẫu để minh họa xu hướng. Dao động quanh quy mô
 * của hôm nay (±25%, cuối tuần thấp hơn) để biểu đồ không lệch hẳn khi demo ít đơn.
 */
export function buildSampleHistory(
  today: Date,
  baseOrders: number,
  baseAvgOrder: number,
  days = 13
): DailyRevenue[] {
  const rows: DailyRevenue[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const rand = seeded(isoDay(d));
    const weekday = d.getDay();
    const weekendFactor = weekday === 0 || weekday === 6 ? 0.72 : 1;
    const orders = Math.max(1, Math.round(baseOrders * (0.8 + rand() * 0.45) * weekendFactor));
    const avg = baseAvgOrder * (0.92 + rand() * 0.16);
    const collected = Math.round((orders * avg) / 1000) * 1000;
    rows.push({
      date: isoDay(d),
      collected,
      uncollected: 0,
      orders,
      booms: Array.from({ length: orders }, () => rand()).filter((r) => r < 0.025).length,
      isToday: false,
      isSample: true,
    });
  }
  return rows;
}

export function computeAnalytics(
  orders: Order[],
  flags: CustomerFlag[],
  now: Date = new Date(),
  options: { includeSampleHistory?: boolean } = {}
): BusinessAnalytics {
  const includeSampleHistory = options.includeSampleHistory ?? true;
  const active = orders.filter((o) => o.status !== "BOOMED");
  const booms = orders.length - active.length;
  const flaggedKeys = new Set(flags.map((f) => f.customerKey));

  const expected = active.reduce((s, o) => s + o.totalAmount, 0);
  const collected = active.reduce(
    (s, o) => s + Math.min(o.paidAmount, o.totalAmount),
    0
  );
  const cash = active.reduce((s, o) => s + (o.cashAmount ?? 0), 0);
  const bank = Math.max(0, collected - cash);
  const uncollected = Math.max(0, expected - collected);
  const unpaidOrders = active.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  ).length;
  const riskyOrders = active.filter(
    (o) =>
      (o.status === "PENDING" || o.status === "PARTIAL") &&
      flaggedKeys.has(normalizeCustomerKey(o.customerAlias))
  ).length;
  const lowConfidenceOrders = active.filter((o) => o.confidenceMin < 0.8).length;

  const sample = includeSampleHistory
    ? buildSampleHistory(
        now,
        active.length > 0 ? active.length : 45,
        active.length > 0 ? expected / active.length : 52000
      )
    : [];
  const history: DailyRevenue[] = [
    ...sample,
    {
      date: isoDay(now),
      collected,
      uncollected,
      orders: active.length,
      booms,
      isToday: true,
      isSample: false,
    },
  ];
  const avgDailyRevenue =
    sample.length > 0
      ? Math.round(sample.reduce((s, d) => s + d.collected, 0) / sample.length)
      : collected;
  const totalOrders = history.reduce((s, d) => s + d.orders + d.booms, 0);
  const totalBooms = history.reduce((s, d) => s + d.booms, 0);

  // Top món theo doanh thu hôm nay
  const itemMap = new Map<string, { value: number; qty: number; unit?: string }>();
  for (const o of active) {
    for (const it of o.items) {
      const name = it.name.replace(" (?)", "").trim();
      const cur = itemMap.get(name) ?? { value: 0, qty: 0, unit: it.unit };
      cur.value += it.qty * it.unitPrice;
      cur.qty += it.qty;
      itemMap.set(name, cur);
    }
  }
  const topItems: RankedRow[] = Array.from(itemMap.entries())
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 6)
    .map(([label, v]) => ({
      label,
      value: Math.round(v.value),
      detail: `${Number(v.qty.toFixed(2))} ${v.unit ?? "phần"}`,
    }));

  // Doanh thu theo điểm nhận
  const zoneMap = new Map<string, { value: number; orders: number }>();
  for (const o of active) {
    const zone = o.buildingOrTable || "Điểm giao chung";
    const cur = zoneMap.get(zone) ?? { value: 0, orders: 0 };
    cur.value += o.totalAmount;
    cur.orders += 1;
    zoneMap.set(zone, cur);
  }
  const zones: RankedRow[] = Array.from(zoneMap.entries())
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 6)
    .map(([label, v]) => ({ label, value: v.value, detail: `${v.orders} đơn` }));

  // Khách hôm nay
  const custMap = new Map<string, CustomerRow>();
  for (const o of orders) {
    const key = normalizeCustomerKey(o.customerAlias);
    const cur = custMap.get(key) ?? {
      name: o.customerAlias,
      orders: 0,
      spend: 0,
      flagged: flaggedKeys.has(key),
    };
    cur.orders += 1;
    if (o.status !== "BOOMED") cur.spend += o.totalAmount;
    custMap.set(key, cur);
  }
  const customers = Array.from(custMap.values())
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 6);

  // Gợi ý điều chỉnh (quy tắc đơn giản, đọc từ số liệu ở trên)
  const insights: string[] = [];
  if (unpaidOrders > 0) {
    insights.push(
      `Còn ${unpaidOrders} đơn chưa thu ${formatVND(uncollected)}: gửi QR cho từng khách trước giờ giao, hoặc dùng "Nhắc nợ khéo".`
    );
  }
  if (riskyOrders > 0) {
    insights.push(
      `${riskyOrders} đơn chưa trả đến từ khách từng bom hàng: yêu cầu chuyển khoản trước rồi mới làm món.`
    );
  }
  if (topItems[0] && expected > 0) {
    const share = Math.round((topItems[0].value / expected) * 100);
    insights.push(
      `"${topItems[0].label}" chiếm ${share}% doanh thu hôm nay: chuẩn bị nguyên liệu cho món này trước.`
    );
  }
  if (zones[0] && zones[0].label && active.length > 1) {
    insights.push(
      `${zones[0].label} nhiều đơn nhất (${zones[0].detail}): gom thành một chuyến giao.`
    );
  }
  if (collected > 0 && cash / collected >= 0.3) {
    insights.push(
      `Tiền mặt chiếm ${Math.round((cash / collected) * 100)}% số đã thu: đối chiếu với shipper cuối ca.`
    );
  }
  if (lowConfidenceOrders > 0) {
    insights.push(
      `${lowConfidenceOrders} đơn AI chưa chắc món (thẻ vàng): kiểm tra lại trước khi nấu.`
    );
  }
  if (sample.length > 0 && avgDailyRevenue > 0 && expected > 0) {
    const diff = Math.round(((expected - avgDailyRevenue) / avgDailyRevenue) * 100);
    insights.push(
      diff >= 0
        ? `Dự thu hôm nay cao hơn ${diff}% so với trung bình 13 ngày trước.`
        : `Dự thu hôm nay thấp hơn ${Math.abs(diff)}% so với trung bình 13 ngày trước${diff <= -15 ? ": cân nhắc đăng thêm bài gom món" : ""}.`
    );
  }

  return {
    today: {
      expected,
      collected,
      bank,
      cash,
      uncollected,
      orders: active.length,
      unpaidOrders,
      avgOrderValue: active.length > 0 ? Math.round(expected / active.length) : 0,
      booms,
      riskyOrders,
      lowConfidenceOrders,
    },
    history,
    avgDailyRevenue,
    boomRate: totalOrders > 0 ? totalBooms / totalOrders : 0,
    topItems,
    zones,
    customers,
    insights,
  };
}

// ───────────────────────── Đăng bán ở đâu ra nhiều đơn ─────────────────────────

export interface PostStat {
  batchId: string;
  title: string;
  sourceName: string;
  sourceType: OrderBatchSource["sourceType"];
  postedAt?: string;
  comments: number;
  orders: number;
  booms: number;
  revenue: number;
  /** Đơn / bình luận: bao nhiêu bình luận thành đơn */
  conversion: number;
}

export interface SourceStat {
  sourceName: string;
  sourceType: OrderBatchSource["sourceType"];
  posts: number;
  orders: number;
  revenue: number;
  ordersPerPost: number;
  conversion: number;
  booms: number;
}

export interface PostAnalytics {
  posts: PostStat[];
  sources: SourceStat[];
  insights: string[];
}

const TIME_SLOTS: Array<{ label: string; from: number; to: number }> = [
  { label: "sáng (6–10h)", from: 6, to: 10 },
  { label: "trưa (10–14h)", from: 10, to: 14 },
  { label: "chiều (14–18h)", from: 14, to: 18 },
  { label: "tối (18–23h)", from: 18, to: 23 },
];

function slotOf(iso?: string): string | null {
  if (!iso) return null;
  const h = new Date(iso).getHours();
  return TIME_SLOTS.find((s) => h >= s.from && h < s.to)?.label ?? null;
}

/**
 * Gom đơn theo bài viết gốc (đợt đơn có nguồn) và theo nơi đăng (nhóm / Trang).
 * Tỉ lệ chốt = số đơn / số bình luận đã bóc của bài.
 */
export function computePostAnalytics(
  orders: Order[],
  sources: Record<string, OrderBatchSource>
): PostAnalytics {
  const byBatch = new Map<string, Order[]>();
  for (const o of orders) {
    if (!o.batchId || !sources[o.batchId]) continue;
    const list = byBatch.get(o.batchId) ?? [];
    list.push(o);
    byBatch.set(o.batchId, list);
  }

  const posts: PostStat[] = Object.values(sources)
    .map((src) => {
      const list = byBatch.get(src.batchId) ?? [];
      const active = list.filter((o) => o.status !== "BOOMED");
      const revenue = active.reduce((s, o) => s + o.totalAmount, 0);
      return {
        batchId: src.batchId,
        title: src.title,
        sourceName: src.sourceName,
        sourceType: src.sourceType,
        postedAt: src.postedAt,
        comments: src.commentCount,
        orders: active.length,
        booms: list.length - active.length,
        revenue,
        // Một bình luận có thể bị tách thành 2 đơn: giới hạn 100% để không gây hiểu nhầm
        conversion: src.commentCount > 0 ? Math.min(1, active.length / src.commentCount) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.orders - a.orders);

  const sourceMap = new Map<string, SourceStat & { comments: number }>();
  for (const p of posts) {
    const cur =
      sourceMap.get(p.sourceName) ??
      {
        sourceName: p.sourceName,
        sourceType: p.sourceType,
        posts: 0,
        orders: 0,
        revenue: 0,
        ordersPerPost: 0,
        conversion: 0,
        booms: 0,
        comments: 0,
      };
    cur.posts += 1;
    cur.orders += p.orders;
    cur.revenue += p.revenue;
    cur.booms += p.booms;
    cur.comments += p.comments;
    sourceMap.set(p.sourceName, cur);
  }
  const sourcesOut: SourceStat[] = Array.from(sourceMap.values())
    .map(({ comments, ...s }) => ({
      ...s,
      ordersPerPost: s.posts > 0 ? s.orders / s.posts : 0,
      conversion: comments > 0 ? Math.min(1, s.orders / comments) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Gợi ý chỉ đưa ra khi đủ dữ liệu để so sánh
  const insights: string[] = [];
  const withOrders = posts.filter((p) => p.orders > 0);
  if (sourcesOut.length >= 2 && sourcesOut[0].revenue > 0) {
    const best = sourcesOut[0];
    insights.push(
      `${best.sourceName} mang về nhiều tiền nhất: ${formatVND(best.revenue)} từ ${best.posts} bài (${best.ordersPerPost.toFixed(1).replace(".", ",")} đơn/bài). Ưu tiên đăng ở đây.`
    );
  }
  const convSources = sourcesOut.filter((s) => s.posts > 0 && s.orders > 0);
  if (convSources.length >= 2) {
    const top = [...convSources].sort((a, b) => b.conversion - a.conversion)[0];
    if (top.sourceName !== sourcesOut[0]?.sourceName) {
      insights.push(
        `${top.sourceName} có tỉ lệ chốt cao nhất (${Math.round(top.conversion * 100)}% bình luận thành đơn): khách ở đây đặt dứt khoát, nên đăng đều hơn.`
      );
    }
  }
  if (convSources.length >= 2) {
    const low = [...convSources].sort((a, b) => a.conversion - b.conversion)[0];
    if (low.conversion < 0.5) {
      insights.push(
        `${low.sourceName} chỉ ${Math.round(low.conversion * 100)}% bình luận thành đơn: khách hỏi nhiều mà ít đặt, nên ghi rõ giá, điểm giao và giờ chốt ngay trong bài.`
      );
    }
  }
  const slotStats = new Map<string, { orders: number; posts: number }>();
  for (const p of withOrders) {
    const slot = slotOf(p.postedAt);
    if (!slot) continue;
    const cur = slotStats.get(slot) ?? { orders: 0, posts: 0 };
    cur.orders += p.orders;
    cur.posts += 1;
    slotStats.set(slot, cur);
  }
  if (slotStats.size >= 2) {
    const [slot, st] = Array.from(slotStats.entries()).sort(
      (a, b) => b[1].orders / b[1].posts - a[1].orders / a[1].posts
    )[0];
    insights.push(
      `Bài đăng buổi ${slot} ra nhiều đơn nhất (${(st.orders / st.posts).toFixed(1).replace(".", ",")} đơn/bài).`
    );
  }
  const weak = sourcesOut.filter((s) => s.posts >= 1 && s.orders === 0);
  if (weak.length > 0 && sourcesOut.length >= 2) {
    insights.push(
      `${weak.map((s) => s.sourceName).join(", ")} chưa ra đơn nào: cân nhắc đổi giờ đăng hoặc chuyển sang nhóm khác.`
    );
  }
  const boomy = sourcesOut.find((s) => s.booms >= 2);
  if (boomy) {
    insights.push(`${boomy.sourceName} có ${boomy.booms} đơn bị bom: với nhóm này nên thu tiền trước.`);
  }

  return { posts, sources: sourcesOut, insights };
}
