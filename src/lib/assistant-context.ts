import { formatDeliveryTime, formatVND } from "@/lib/core-engine";
import type { CustomerFlag, Order, OrderStatus } from "@/types/khop";

/**
 * Ngữ cảnh cho Trợ lý hỏi đáp.
 * Chỉ gồm thông tin kinh doanh (mã đơn, tên gọi khách, điểm giao, món, tiền, trạng thái, giờ giao).
 * KHÔNG đưa SĐT, số phòng, comment gốc hay ảnh của khách ra khỏi trình duyệt.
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
}

export interface AssistantContext {
  text: string;
  facts: AssistantFacts;
}

const MAX_ORDER_LINES = 60;

export function buildAssistantContext(params: {
  orders: Order[];
  customerFlags: CustomerFlag[];
  shopName: string;
  isDemo: boolean;
}): AssistantContext {
  const { orders, customerFlags, shopName, isDemo } = params;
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
