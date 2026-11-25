import type {
  GateType,
  MatchStatus,
  Order,
  OrderStatus,
} from "@/types/khop";

/**
 * Core Engine ("1 Lõi AI – 2 Cổng vào")
 * Shared business logic for order code generation, dynamic VietQR,
 * payment reconciliation (exact / shortfall / overpayment), kitchen summary,
 * and privacy-safe TTS audio alerts.
 */

export function generateOrderCode(
  gate: GateType,
  zoneOrTable: string,
  sequence: number
): string {
  const seqStr = String(sequence).padStart(2, "0");
  if (gate === "COUNTER") {
    const tableMatch = zoneOrTable.match(/\d+/);
    const tableNum = tableMatch ? tableMatch[0].padStart(2, "0") : seqStr;
    return `#B${tableNum}`;
  }

  const buildingMatch = zoneOrTable.toUpperCase().match(/[A-Z]\d+/);
  const prefix = buildingMatch ? buildingMatch[0] : "S1";
  return `#${prefix}-${seqStr}`;
}

/**
 * Extracts normalized order code (e.g. "#S2-09" or "#B03") from bank transfer memo.
 * Handles messy user memos like "NGUYEN THI HOA CK S2 09", "MOMO S209", "ban 3 B03".
 */
export function extractOrderCodeFromMemo(memo: string): string | null {
  const upper = memo.toUpperCase();

  // Pattern 1: Condo code like #S2-09, S2-09, S2 09, S209
  const condoMatch = upper.match(/#?([A-Z]\d)[-\s]?(\d{2})\b/);
  if (condoMatch) {
    return `#${condoMatch[1]}-${condoMatch[2]}`;
  }

  // Pattern 2: Counter code like #B03, B03, B3
  const counterMatch = upper.match(/#?B0?(\d{1,2})\b/);
  if (counterMatch) {
    return `#B${counterMatch[1].padStart(2, "0")}`;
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
  isNote?: boolean;
}

/**
 * Aggregates total dishes to cook & special kitchen notes across all orders.
 */
export function aggregateKitchenItems(orders: Order[]): KitchenSummaryBadge[] {
  const itemCounts = new Map<string, number>();
  const noteCounts = new Map<string, number>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = item.name.trim();
      itemCounts.set(key, (itemCounts.get(key) ?? 0) + item.qty);
      if (item.note && item.note.trim()) {
        const noteKey = item.note.trim();
        noteCounts.set(noteKey, (noteCounts.get(noteKey) ?? 0) + item.qty);
      }
    }
  }

  const dishBadges: KitchenSummaryBadge[] = Array.from(itemCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count, isNote: false }));

  const noteBadges: KitchenSummaryBadge[] = Array.from(noteCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count, isNote: true }));

  return [...dishBadges, ...noteBadges];
}

/**
 * Privacy-Safe TTS Generator (Gate 2 Audio Privacy Rule)
 * STRICTLY reads ONLY table/order code and amount. NEVER reads customer names.
 */
export function buildPrivacySafeTTSMessage(
  tableLabel: string,
  matchStatus: MatchStatus,
  receivedAmount: number,
  diffAmount: number
): string {
  const safeTable = tableLabel.replace(/[^a-zA-ZÀ-ỹ0-9\s]/g, "").trim() || "Đơn hàng";
  const toThousands = (val: number) => Math.round(Math.abs(val) / 1000);

  if (matchStatus === "EXACT") {
    return `${safeTable} đủ ${toThousands(receivedAmount)} nghìn`;
  }
  if (matchStatus === "SHORTFALL") {
    return `Cảnh báo! ${safeTable} thiếu ${toThousands(diffAmount)} nghìn!`;
  }
  if (matchStatus === "OVERPAYMENT") {
    return `${safeTable} dư ${toThousands(diffAmount)} nghìn`;
  }
  return `Nhận ${toThousands(receivedAmount)} nghìn chưa rõ mã đơn`;
}

/**
 * Generates a polite debt-reminder message for unpaid condo orders.
 */
export function buildPoliteReminderMessage(
  order: Order,
  paymentLink: string
): string {
  const itemsText = order.items
    .map((i) => `${i.qty} ${i.name}${i.note ? ` (${i.note})` : ""}`)
    .join(", ");
  return `Dạ em chào ${order.customerAlias} (${order.buildingOrTable}) ạ! Đơn ${order.orderCode} (${itemsText}) tổng ${formatVND(order.totalAmount)} bếp đã lên lịch giao. Anh/chị quét mã Tin Ting tại link này để tiền về tự ting đúng đơn giúp em nha: ${paymentLink} ❤️`;
}

