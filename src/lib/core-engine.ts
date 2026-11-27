import type {
  GateType,
  MatchStatus,
  Order,
  OrderStatus,
} from "@/types/khop";

/**
 * Tin Ting Core Engine
 * Shared business logic for order code generation, dynamic VietQR,
 * payment reconciliation (exact / shortfall / overpayment) and kitchen summary.
 */

export function deriveZonePrefix(dropOffPoint: string): string {
  const raw = dropOffPoint.trim();
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();

  // Explicit building/block code like S2, A1, E2, BA4, B3, T1
  const codeMatch = upper.match(/\b([A-Z]{1,2}\d{1,2})\b/);
  if (codeMatch) return codeMatch[1];

  // Gates & fences (Rào cổng, Cổng chính, Cổng sau, Cổng phụ, Cổng 2...)
  const gateNum = lower.match(/(?:cổng|cong|rào|rao)\s*(\d{1,2})/);
  if (gateNum) return `C${gateNum[1]}`;
  if (lower.includes("cổng sau") || lower.includes("rào sau")) return "CS";
  if (lower.includes("cổng chính") || lower.includes("rào chính")) return "CC";
  if (lower.includes("cổng phụ") || lower.includes("hàng rào") || lower.includes("rào cổng")) return "RC";

  // Khu A/B/C, Block A/B/C, Tháp A/B/C
  const khuMatch = upper.match(/(?:KHU|BLOCK|THÁP|THAP|TÒA|TOA)\s*([A-Z])/);
  if (khuMatch) return `K${khuMatch[1]}`;

  // Reception / Security / Parking
  if (lower.includes("lễ tân") || lower.includes("le tan")) return "LT";
  if (lower.includes("bảo vệ") || lower.includes("bao ve")) return "BV";
  if (lower.includes("bãi xe") || lower.includes("hầm xe")) return "BX";

  return "DN";
}

export function generateOrderCode(
  _gate: GateType,
  dropOffPoint: string,
  sequence: number
): string {
  const seqStr = String(sequence).padStart(2, "0");
  const prefix = deriveZonePrefix(dropOffPoint);
  return `#${prefix}-${seqStr}`;
}

/**
 * Extracts normalized order code (e.g. "#S2-09", "#RC-03", "#BA4-02") from bank transfer memo.
 * Handles messy user memos like "NGUYEN THI HOA CK S2 09", "MOMO RC03".
 */
export function extractOrderCodeFromMemo(memo: string): string | null {
  const upper = memo.toUpperCase();

  // Pattern 1: Zone-based code like #S2-09, RC-03, KB04, BA4-02, LT-01, C2-05
  const zoneMatch = upper.match(
    /(?:#|\b)(?!CK|TT|VN|MB|VCB|TCB|MOMO|TINTING)([A-Z]{1,2}\d?|[A-Z]\d{1,2})[-\s]?(\d{2,3})\b/
  );
  if (zoneMatch) {
    return `#${zoneMatch[1]}-${zoneMatch[2]}`;
  }

  return null;
}

export interface VietQRParams {
  bankCode: string; // e.g. "MB", "VCB", "TCB"
  accountNo: string;
  accountName: string;
  amount: number;
  orderCode: string;
  extraNote?: string;
}

/**
 * Generates a dynamic Napas VietQR image URL with pre-filled amount & order code.
 */
export function buildVietQRUrl({
  bankCode,
  accountNo,
  accountName,
  amount,
  orderCode,
  extraNote,
}: VietQRParams): string {
  const cleanCode = orderCode.replace("#", "");
  const addInfo = extraNote
    ? `TINTING ${cleanCode} ${extraNote}`
    : `TINTING ${cleanCode}`;
  const params = new URLSearchParams({
    amount: String(Math.max(0, Math.round(amount))),
    addInfo,
    accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNo)}-compact2.png?${params.toString()}`;
}

export interface ReconciliationResult {
  matchStatus: MatchStatus;
  diffAmount: number; // positive = overpaid, negative = shortfall, 0 = exact
  newOrderStatus: OrderStatus;
  totalPaid: number;
  label: string;
}

/**
 * Core Payment Reconciliation Algorithm
 * Determines EXACT, SHORTFALL, or OVERPAYMENT based on expected vs received amount.
 */
export function reconcilePayment(
  expectedAmount: number,
  previouslyPaid: number,
  incomingAmount: number
): ReconciliationResult {
  const totalPaid = previouslyPaid + incomingAmount;
  const diffAmount = totalPaid - expectedAmount;

  if (diffAmount === 0) {
    return {
      matchStatus: "EXACT",
      diffAmount: 0,
      newOrderStatus: "PAID",
      totalPaid,
      label: "Khớp đủ 100%",
    };
  }

  if (diffAmount < 0) {
    return {
      matchStatus: "SHORTFALL",
      diffAmount,
      newOrderStatus: "PARTIAL",
      totalPaid,
      label: `Thiếu ${formatVNDShort(Math.abs(diffAmount))}`,
    };
  }

  return {
    matchStatus: "OVERPAYMENT",
    diffAmount,
    newOrderStatus: "OVERPAID",
    totalPaid,
    label: `Dư ${formatVNDShort(diffAmount)}`,
  };
}

/**
 * Chuẩn hóa tên khách để nhận ra cùng một người qua nhiều đơn
 * ("Mèo Ú", "meo u", "MÈO Ú " → "meo u").
 */
export function normalizeCustomerKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function formatVNDShort(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1000 && abs % 1000 === 0) {
    return `${abs / 1000}k`;
  }
  return formatVND(abs);
}

export interface KitchenSummaryBadge {
  label: string;
  count: number;
  unit?: string;
  isNote?: boolean;
}

/**
 * Aggregates total items to prepare & special notes across all orders,
 * preserving selling units (e.g. "2.5 kg Sầu riêng Ri6", "4 ly Trà sữa", "8 hộp Sườn bì").
 */
export function aggregateKitchenItems(orders: Order[]): KitchenSummaryBadge[] {
  const itemCounts = new Map<string, { label: string; unit?: string; count: number }>();
  const noteCounts = new Map<string, number>();

  for (const order of orders) {
    for (const item of order.items) {
      const unit = item.unit?.trim();
      const key = `${item.name.trim()}__${unit || ""}`;
      const existing = itemCounts.get(key);
      const nextCount = Number(((existing?.count ?? 0) + item.qty).toFixed(2));
      itemCounts.set(key, {
        label: item.name.trim(),
        unit,
        count: nextCount,
      });

      if (item.note && item.note.trim()) {
        const noteKey = item.note.trim();
        noteCounts.set(noteKey, Number(((noteCounts.get(noteKey) ?? 0) + item.qty).toFixed(2)));
      }
    }
  }

  const dishBadges: KitchenSummaryBadge[] = Array.from(itemCounts.values())
    .sort((a, b) => b.count - a.count)
    .map((entry) => ({
      label: entry.label,
      count: entry.count,
      unit: entry.unit,
      isNote: false,
    }));

  const noteBadges: KitchenSummaryBadge[] = Array.from(noteCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count, isNote: true }));

  return [...dishBadges, ...noteBadges];
}

/**
 * Tin nhắn thông báo đơn theo nguyên tắc ZERO-LINK (không gắn URL lạ dưới bình luận Facebook/Zalo).
 * Khách mở ứng dụng Tin Ting để thấy đơn chờ thanh toán có huy hiệu xác thực,
 * hoặc quét trực tiếp mã VietQR động trên màn hình Shipper khi nhận hàng.
 */
export function buildPaymentQRMessage(
  order: Order,
  amount: number
): string {
  const items = order.items
    .map((i) => `${i.unit ? `${i.qty} ${i.unit}` : `${i.qty}x`} ${i.name.replace(" (?)", "")}`)
    .join(", ");
  const code = order.orderCode.replace("#", "");
  return [
    `[Tin Ting - Xác nhận đơn ${order.orderCode}]`,
    `Khách: ${order.customerAlias} (${order.buildingOrTable})`,
    `Món: ${items} — Tổng: ${formatVND(amount)}.`,
    `Mời bạn mở app Tin Ting để xem đơn chờ thanh toán (có huy hiệu quán xác thực) hoặc quét mã VietQR trực tiếp từ Shipper khi nhận hàng.`,
    `Nếu chuyển khoản thủ công, ghi nội dung: TINTING ${code}. (Lưu ý Zero-Link: Quán KHÔNG gửi đường link thanh toán lạ dưới bình luận để tránh lừa đảo).`,
  ].join("\n");
}

/**
 * Generates a polite Zero-Link reminder message for unpaid orders (no external URLs).
 */
export function buildPoliteReminderMessage(
  order: Order,
  _unusedLink?: string
): string {
  void _unusedLink;
  const itemsText = order.items
    .map((i) => `${i.qty} ${i.name}${i.note ? ` (${i.note})` : ""}`)
    .join(", ");
  const code = order.orderCode.replace("#", "");
  return `Chào ${order.customerAlias} (${order.buildingOrTable}), đơn ${order.orderCode} (${itemsText}) tổng ${formatVND(order.totalAmount)} đã sẵn sàng giao. Bạn vui lòng mở Tin Ting để xem đơn chờ thanh toán có huy hiệu quán xác thực hoặc quét VietQR trực tiếp từ shipper (nội dung CK: TINTING ${code}). Quán áp dụng Zero-Link nên không gửi đường link lạ dưới bình luận.`;
}

