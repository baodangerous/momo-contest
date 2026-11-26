import { formatVND, normalizeCustomerKey } from "@/lib/core-engine";
import type { CustomerFlag, Order } from "@/types/khop";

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
  now: Date = new Date()
): BusinessAnalytics {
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

  const sample = buildSampleHistory(
    now,
    active.length > 0 ? active.length : 45,
    active.length > 0 ? expected / active.length : 52000
  );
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
      : 0;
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
  if (avgDailyRevenue > 0 && expected > 0) {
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
