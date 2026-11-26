import type {
  GateType,
  MatchStatus,
  Order,
  OrderStatus,
} from "@/types/khop";

/**
 * Tin Ting Core Engine
 * Shared business logic for order code generation, dynamic VietQR,
 * payment reconciliation (exact / shortfall / overpayment), kitchen summary,
 * and privacy-safe TTS audio alerts.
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

  const prefix = deriveZonePrefix(zoneOrTable);
  return `#${prefix}-${seqStr}`;
}

/**
 * Extracts normalized order code (e.g. "#S2-09", "#RC-03", "#BA4-02", "#B03") from bank transfer memo.
 * Handles messy user memos like "NGUYEN THI HOA CK S2 09", "MOMO RC03", "ban 3 B03".
 */
export function extractOrderCodeFromMemo(memo: string): string | null {
  const upper = memo.toUpperCase();

  // Pattern 1: Zone-based code like #S2-09, RC-03, KB04, BA4-02, LT-01, C2-05
  const zoneMatch = upper.match(
    /(?:#|\b)(?!CK|TT|VN|MB|VCB|TCB|MOMO|TINTING)([A-Z]{1,2}\d?|[A-Z]\d{1,2})[-\s]?(\d{2})\b/
  );
  if (zoneMatch) {
    return `#${zoneMatch[1]}-${zoneMatch[2]}`;
  }

  // Pattern 2: Counter code like #B03, B03, B3
  const counterMatch = upper.match(/(?:#|\b)B0?(\d{1,2})\b/);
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

