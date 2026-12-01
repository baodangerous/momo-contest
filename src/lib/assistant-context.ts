import { computeAnalytics } from "@/lib/analytics";
import { formatDeliveryTime, formatVND } from "@/lib/core-engine";
import { maskPIIBeforeAI } from "@/lib/privacy";
import type {
  CustomerFlag,
  MatchStatus,
  Order,
  OrderStatus,
  PaymentTransaction,
} from "@/types/khop";

/**
 * Ngữ cảnh cho Trợ lý hỏi đáp.
 * Chỉ gồm thông tin kinh doanh (mã đơn, tên gọi khách, điểm giao, món, tiền, trạng thái, giờ giao),
 * giao dịch tiền về và doanh thu 14 ngày (cùng cách tính với tab Báo cáo).
 * KHÔNG đưa SĐT, số phòng, comment gốc hay ảnh của khách ra khỏi trình duyệt.
 * Tên chủ tài khoản chuyển khoản được rút gọn (VD "L. M. KHOI"), nội dung chuyển khoản được che
 * SĐT/số phòng và mọi dãy từ 9 chữ số (số tài khoản, số thẻ).
 */

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Chưa trả",
  PARTIAL: "Thiếu tiền",
  PAID: "Đã trả",
  OVERPAID: "Chuyển dư",
  ESCROW_HELD: "Đang giữ tiền",
  DELIVERED: "Đã giao",
  BOOMED: "Bom hàng",
};

const MATCH_LABEL: Record<MatchStatus, string> = {
  EXACT: "khớp đủ",
  SHORTFALL: "thiếu tiền",
  OVERPAYMENT: "chuyển dư",
  UNMATCHED: "chưa rõ đơn",
};

const PROVIDER_LABEL: Record<PaymentTransaction["provider"], string> = {
  SEPAY: "SePay",
  CASSO: "Casso",
  PAYOS: "payOS",
  MOMO: "MoMo",
  DEMO: "giả lập",
  CASH: "tiền mặt",
};

/** "LE MINH KHOI" → "L. M. KHOI": đủ để nhận ra khách, không gửi nguyên họ tên thật cho AI */
export function shortenSenderName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? "";
  return [...parts.slice(0, -1).map((p) => `${p[0]}.`), parts[parts.length - 1]].join(" ");
}

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

/**
 * Nội dung chuyển khoản: che SĐT/số phòng, dãy từ 9 chữ số (số tài khoản, số thẻ),
 * và rút gọn họ tên người chuyển nếu ngân hàng tự chèn vào nội dung ("LE THI MINH CHUYEN TIEN").
 */
function sanitizeMemo(memo: string, senderName: string): string {
  let text = maskPIIBeforeAI(memo).maskedText.replace(/\d{9,}/g, "[SỐ_TK_ĐÃ_CHE]");
  const words = stripAccents(senderName).trim().split(/\s+/).filter((w) => w.length > 0);
  if (words.length >= 2) {
    const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = new RegExp(`\\b${escaped.join("\\s+")}\\b`, "gi");
    text = stripAccents(text).replace(pattern, shortenSenderName(senderName));
  }
  return text.slice(0, 80);
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

/** Số liệu tính sẵn: dùng cho bộ trả lời dự phòng khi không gọi được AI */
export interface AssistantFacts {
  shopName: string;
  totalOrders: number;
  boomedOrders: number;
  portions: number;
  expected: number;
  collected: number;
  remaining: number;
  cashCollected: number;
  unpaid: Array<{ code: string; customer: string; zone: string; owed: number; status: string }>;
  ambiguous: Array<{ code: string; customer: string }>;
  topDishes: Array<{ name: string; qty: number; revenue: number }>;
  zones: Array<{ name: string; orders: number; portions: number; owed: number; earliest?: string }>;
  riskyCustomers: Array<{ name: string; boomCount: number }>;
  revenueHistory: Array<{ date: string; collected: number; orders: number; isSample: boolean; isToday: boolean }>;
  avgDailyRevenue: number;
  historyIsSample: boolean;
  transactions: Array<{
    time: string;
    amount: number;
    provider: string;
    sender: string;
    match: string;
    orderCode?: string;
    diff: number;
  }>;
  unmatchedCount: number;
  unmatchedAmount: number;
}

export interface AssistantContext {
  text: string;
  facts: AssistantFacts;
}

const MAX_ORDER_LINES = 50;
const MAX_TX_LINES = 30;

export function buildAssistantContext(params: {
  orders: Order[];
  customerFlags: CustomerFlag[];
  shopName: string;
  isDemo: boolean;
  /** Toàn bộ giao dịch tiền về (mới nhất trước) */
  transactions?: PaymentTransaction[];
}): AssistantContext {
  const { orders, customerFlags, shopName, isDemo } = params;
  const transactions = [...(params.transactions ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const active = orders.filter((o) => o.status !== "BOOMED");

  let portions = 0;
  let expected = 0;
  let collected = 0;
  let cashCollected = 0;
  const dishes = new Map<string, { qty: number; revenue: number }>();
  const zones = new Map<string, { orders: number; portions: number; owed: number; times: string[] }>();

  for (const o of active) {
    const qty = o.items.reduce((s, i) => s + i.qty, 0);
    portions += qty;
    expected += o.totalAmount;
    const paid = Math.min(o.paidAmount, o.totalAmount);
    collected += paid;
    if (o.paymentMethod === "CASH") cashCollected += paid;
    for (const it of o.items) {
      const d = dishes.get(it.name) ?? { qty: 0, revenue: 0 };
      d.qty += it.qty;
      d.revenue += it.qty * it.unitPrice;
      dishes.set(it.name, d);
    }
    const z = zones.get(o.buildingOrTable) ?? { orders: 0, portions: 0, owed: 0, times: [] };
    z.orders += 1;
    z.portions += qty;
    z.owed += Math.max(0, o.totalAmount - o.paidAmount);
    if (o.deliveryTime?.time) z.times.push(o.deliveryTime.time);
    zones.set(o.buildingOrTable, z);
  }

  const unpaid = active
    .filter((o) => o.status === "PENDING" || o.status === "PARTIAL")
    .map((o) => ({
      code: o.orderCode,
      customer: o.customerAlias,
      zone: o.buildingOrTable,
      owed: Math.max(0, o.totalAmount - o.paidAmount),
      status: STATUS_LABEL[o.status],
    }))
    .sort((a, b) => b.owed - a.owed);

  // Doanh thu 14 ngày: dùng đúng cách tính của tab Báo cáo (bản Demo có 13 ngày trước là dữ liệu mẫu)
  const analytics = computeAnalytics(orders, customerFlags, new Date(), {
    includeSampleHistory: isDemo,
  });
  const historyIsSample = analytics.history.some((d) => d.isSample);
  const unmatchedTx = transactions.filter((t) => t.matchStatus === "UNMATCHED" && !t.assignedOrderCode);

  const facts: AssistantFacts = {
    shopName,
    totalOrders: active.length,
    boomedOrders: orders.length - active.length,
    portions,
    expected,
    collected,
    remaining: Math.max(0, expected - collected),
    cashCollected,
    unpaid,
    ambiguous: active
      .filter((o) => o.confidenceMin < 0.8)
      .map((o) => ({ code: o.orderCode, customer: o.customerAlias })),
    topDishes: Array.from(dishes.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.qty - a.qty),
    zones: Array.from(zones.entries())
      .map(([name, z]) => ({
        name,
        orders: z.orders,
        portions: z.portions,
        owed: z.owed,
        earliest: z.times.sort()[0],
      }))
      .sort((a, b) => b.orders - a.orders),
    riskyCustomers: customerFlags
      .filter((f) => f.boomCount > 0)
      .map((f) => ({ name: f.displayName, boomCount: f.boomCount }))
      .sort((a, b) => b.boomCount - a.boomCount),
    revenueHistory: analytics.history.map((d) => ({
      date: d.date,
      collected: d.collected,
      orders: d.orders,
      isSample: d.isSample,
      isToday: d.isToday,
    })),
    avgDailyRevenue: analytics.avgDailyRevenue,
    historyIsSample,
    transactions: transactions.slice(0, MAX_TX_LINES).map((t) => ({
      time: timeLabel(t.createdAt),
      amount: t.amount,
      provider: PROVIDER_LABEL[t.provider] ?? t.provider,
      sender: shortenSenderName(t.senderName || ""),
      match: t.assignedOrderCode ? `gán tay vào ${t.assignedOrderCode}` : MATCH_LABEL[t.matchStatus],
      orderCode: t.assignedOrderCode ?? t.orderCode,
      diff: t.diffAmount,
    })),
    unmatchedCount: unmatchedTx.length,
    unmatchedAmount: unmatchedTx.reduce((s, t) => s + t.amount, 0),
  };

  const now = new Date();
  const lines: string[] = [];
  lines.push(
    `Quán: ${shopName}${isDemo ? " (bản Demo, dữ liệu mẫu)" : ""}. Thời điểm hỏi: ${now.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}.`
  );
  lines.push(
    `TỔNG QUAN: ${facts.totalOrders} đơn đang xử lý (${facts.boomedOrders} đơn bom hàng không tính) · ${portions} phần · dự thu ${formatVND(expected)} · đã thu ${formatVND(collected)} (tiền mặt ${formatVND(cashCollected)}) · còn phải thu ${formatVND(facts.remaining)} · ${unpaid.length} đơn chưa trả hoặc thiếu tiền · ${facts.ambiguous.length} đơn AI chưa chắc món, cần người bán chọn giúp.`
  );
  if (facts.topDishes.length) {
    lines.push(
      "THEO MÓN: " +
        facts.topDishes
          .slice(0, 15)
          .map((d) => `${d.name} ${d.qty} phần (${formatVND(d.revenue)})`)
          .join("; ")
    );
  }
  if (facts.zones.length) {
    lines.push(
      "THEO ĐIỂM GIAO: " +
        facts.zones
          .map(
            (z) =>
              `${z.name}: ${z.orders} đơn, ${z.portions} phần, chưa thu ${formatVND(z.owed)}${z.earliest ? `, giờ giao sớm nhất ${z.earliest}` : ""}`
          )
          .join("; ")
    );
  }
  if (facts.riskyCustomers.length) {
    lines.push(
      "KHÁCH TỪNG BOM HÀNG: " +
        facts.riskyCustomers.map((c) => `${c.name} (${c.boomCount} lần)`).join("; ")
    );
  }

  // Doanh thu 14 ngày
  const dayLabel = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  if (historyIsSample) {
    lines.push(
      `DOANH THU 14 NGÀY (đã thu theo ngày; các ngày ghi "mẫu" là DỮ LIỆU MẪU của bản Demo để minh họa xu hướng, không phải số thật; chỉ hôm nay là số thật): ` +
        facts.revenueHistory
          .map(
            (d) =>
              `${dayLabel(d.date)}${d.isToday ? " (hôm nay)" : ""}: ${formatVND(d.collected)}, ${d.orders} đơn${d.isSample ? " (mẫu)" : ""}`
          )
          .join("; ") +
        `. Trung bình 13 ngày trước (mẫu): ${formatVND(facts.avgDailyRevenue)}/ngày.`
    );
  } else {
    lines.push(
      `DOANH THU THEO NGÀY: app chưa lưu lịch sử các ngày trước của quán này; chỉ có số hôm nay: đã thu ${formatVND(collected)}, ${facts.totalOrders} đơn. Nếu được hỏi về các ngày trước, trả lời là chưa có dữ liệu.`
    );
  }

  // Giao dịch tiền về
  if (transactions.length === 0) {
    lines.push(
      "GIAO DỊCH TIỀN VỀ: chưa ghi nhận giao dịch chuyển khoản nào qua webhook (tiền mặt được ghi trên từng đơn)."
    );
  } else {
    lines.push(
      `GIAO DỊCH TIỀN VỀ (mới nhất trước${transactions.length > MAX_TX_LINES ? `, hiển thị ${MAX_TX_LINES}/${transactions.length}` : ""}; ${facts.unmatchedCount} khoản chưa rõ đơn, tổng ${formatVND(facts.unmatchedAmount)}; tên người chuyển đã rút gọn):`
    );
    for (const t of transactions.slice(0, MAX_TX_LINES)) {
      const parts = [
        timeLabel(t.createdAt),
        formatVND(t.amount),
        PROVIDER_LABEL[t.provider] ?? t.provider,
        `từ ${shortenSenderName(t.senderName || "") || "không rõ"}`,
        `nội dung "${sanitizeMemo(t.description || "", t.senderName || "")}"`,
        t.assignedOrderCode
          ? `gán tay vào ${t.assignedOrderCode}`
          : `${MATCH_LABEL[t.matchStatus]}${t.orderCode ? ` ${t.orderCode}` : ""}`,
      ];
      if (t.matchStatus === "SHORTFALL") parts.push(`thiếu ${formatVND(Math.abs(t.diffAmount))}`);
      if (t.matchStatus === "OVERPAYMENT") parts.push(`dư ${formatVND(t.diffAmount)}`);
      lines.push(parts.join(" | "));
    }
  }

  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  lines.push(
    `DANH SÁCH ĐƠN (mới nhất trước${sorted.length > MAX_ORDER_LINES ? `, hiển thị ${MAX_ORDER_LINES}/${sorted.length}` : ""}):`
  );
  for (const o of sorted.slice(0, MAX_ORDER_LINES)) {
    const items = o.items
      .map((i) => `${i.qty} ${i.unit ? `${i.unit} ` : ""}${i.name}${i.note ? ` (${i.note})` : ""} ${formatVND(i.unitPrice)}`)
      .join(" + ");
    const parts = [
      o.orderCode,
      o.customerAlias,
      o.buildingOrTable,
      items,
      `tổng ${formatVND(o.totalAmount)}`,
      `đã trả ${formatVND(o.paidAmount)}`,
      STATUS_LABEL[o.status] + (o.paymentMethod === "CASH" ? " (tiền mặt)" : ""),
    ];
    if (o.deliveryTime) parts.push(`giờ giao ${formatDeliveryTime(o.deliveryTime)}`);
    if (o.confidenceMin < 0.8) parts.push("AI chưa chắc món");
    if (o.batchLabel) parts.push(`đợt: ${o.batchLabel}`);
    lines.push(parts.join(" | "));
  }

  return { text: lines.join("\n"), facts };
}
