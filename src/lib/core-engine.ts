import type {
  DeliveryTime,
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

/**
 * Chuẩn mã QR chuyển tiền Ví MoMo (quét trực tiếp bằng app MoMo sẽ điền sẵn SĐT nhận, số tiền và nội dung mã đơn).
 */
export function buildMoMoQRPayload({
  accountNo,
  accountName,
  amount,
  orderCode,
  extraNote,
}: Omit<VietQRParams, "bankCode">): string {
  const cleanPhone = accountNo.replace(/\D/g, "");
  const cleanName = accountName.replace(/\|/g, " ").trim();
  const cleanCode = orderCode.replace("#", "").replace(/\|/g, "");
  const memo = extraNote
    ? `TINTING ${cleanCode} ${extraNote.replace(/\|/g, " ")}`
    : `TINTING ${cleanCode}`;
  const roundedAmount = Math.max(0, Math.round(amount));
  return `2|99|${cleanPhone}|${cleanName}||0|0|${roundedAmount}|${memo}|transfer_myqr`;
}

/**
 * URL ảnh QR MoMo động được render trực tiếp tại /api/qr (không phụ thuộc CDN bên thứ 3).
 */
export function buildMoMoQRUrl({
  accountNo,
  accountName,
  amount,
  orderCode,
}: Omit<VietQRParams, "bankCode">): string {
  const params = new URLSearchParams({
    provider: "MOMO",
    bank: "MOMO",
    acc: accountNo.replace(/\D/g, ""),
    name: accountName,
    amount: String(Math.max(0, Math.round(amount))),
    code: orderCode,
    color: "black",
  });
  return `/api/qr?${params.toString()}`;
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
      label: "Đã khớp đủ",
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
  uncertainCount?: number;
  notes: Array<{ note: string; count: number }>;
}

/**
 * Aggregates dishes to prepare with per-dish kitchen notes grouped underneath,
 * keeping dishes and notes cleanly separated for kitchen staff.
 */
export function aggregateKitchenItems(orders: Order[]): KitchenSummaryBadge[] {
  const itemCounts = new Map<
    string,
    {
      label: string;
      unit?: string;
      count: number;
      uncertainCount: number;
      notes: Map<string, number>;
    }
  >();

  for (const order of orders) {
    for (const item of order.items) {
      const unit = item.unit?.trim();
      const cleanLabel = item.name.replace(" (?)", "").trim();
      const key = `${cleanLabel}__${unit || ""}`;
      const existing = itemCounts.get(key) ?? {
        label: cleanLabel,
        unit,
        count: 0,
        uncertainCount: 0,
        notes: new Map<string, number>(),
      };

      existing.count = Number((existing.count + item.qty).toFixed(2));
      if (item.confidence < 0.8) {
        existing.uncertainCount = Number((existing.uncertainCount + item.qty).toFixed(2));
      }

      if (item.note && item.note.trim()) {
        for (const part of item.note.split(",")) {
          const n = part.trim();
          if (
            !n ||
            n === "Đã xác nhận" ||
            n.startsWith("AI chưa")
          ) {
            continue;
          }
          existing.notes.set(
            n,
            Number(((existing.notes.get(n) ?? 0) + item.qty).toFixed(2))
          );
        }
      }

      itemCounts.set(key, existing);
    }
  }

  return Array.from(itemCounts.values())
    .sort((a, b) => b.count - a.count)
    .map((entry) => ({
      label: entry.label,
      count: entry.count,
      unit: entry.unit,
      uncertainCount: entry.uncertainCount,
      notes: Array.from(entry.notes.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([note, count]) => ({ note, count })),
    }));
}

/**
 * Builds a single group-ready reminder message listing all unpaid / shortfall orders (Zero-Link).
 */
export function buildBulkReminderMessage(orders: Order[]): string {
  const pending = orders.filter(
    (o) => o.status === "PENDING" || o.status === "PARTIAL"
  );
  if (pending.length === 0) return "";
  const lines = pending.map((o) => {
    const remaining = Math.max(0, o.totalAmount - o.paidAmount);
    const code = o.orderCode.replace("#", "");
    const statusNote =
      o.status === "PARTIAL"
        ? `còn thiếu ${formatVND(remaining)}`
        : formatVND(remaining);
    return `- ${o.customerAlias} (${o.buildingOrTable}): ${statusNote} · nội dung CK: TINTING ${code}`;
  });
  return [
    "Chào mọi người, bếp đã lên xong danh sách giao hôm nay. Các đơn dưới đây chưa thanh toán đủ:",
    ...lines,
    "Mọi người mở app Tin Ting hoặc quét mã VietQR khi nhận hàng giúp quán nhé. Cảm ơn cả nhà!",
  ].join("\n");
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


function foldZone(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Khách hay viết tắt điểm giao: "S2" / "Sảnh S2", "BA4" / "Tòa BA4", "Khu A" / "Hàng rào Khu A".
 * Gộp tên ngắn vào tên đầy đủ khi tên ngắn là phần cuối của đúng MỘT tên dài hơn.
 */
export function buildZoneAliases(zones: string[]): Map<string, string> {
  const unique = Array.from(new Set(zones.filter(Boolean)));
  const aliases = new Map<string, string>();
  for (const z of unique) {
    const fz = foldZone(z);
    if (!fz) continue;
    const longer = unique.filter((other) => {
      const fo = foldZone(other);
      return fo !== fz && fo.length > fz.length && (fo.endsWith(` ${fz}`) || fo === fz);
    });
    const sameFold = unique.filter((other) => other !== z && foldZone(other) === fz);
    if (longer.length === 1) aliases.set(z, longer[0]);
    else if (sameFold.length > 0) aliases.set(z, [z, ...sameFold].sort()[0]);
  }
  return aliases;
}

export function canonicalZone(zone: string, aliases: Map<string, string>): string {
  return aliases.get(zone) ?? zone;
}

/** Viết hoa chữ cái đầu tên món: "cơm gà" → "Cơm gà" */
export function tidyDishName(name: string): string {
  const t = name.trim().replace(/\s+/g, " ");
  return t.charAt(0).toLocaleUpperCase("vi") + t.slice(1);
}

export interface PrepDish {
  key: string;
  name: string;
  qty: number;
  unit?: string;
  /** Ghi chú của khách gom theo món: "không hành" × 2, "ít cơm" × 1 */
  notes: Array<{ label: string; qty: number }>;
  /** Số phần AI chưa chắc món (cần người bán xác nhận) */
  unsureQty: number;
}

export interface PrepZone {
  zone: string;
  orders: number;
  qty: number;
}

const UNSURE_NOTE = /(ai chưa chắc|chưa rõ|không rõ|như cũ)/i;

function normalizeDishKey(name: string): string {
  return name.replace(/\s*\(\?\)\s*$/, "").trim().toLowerCase().replace(/\s+/g, " ");
}

function tidyNote(note: string): string {
  const t = note.trim().replace(/\s+/g, " ");
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/**
 * Danh sách cần nấu cho bếp: gộp món trùng tên (khác hoa/thường, có hậu tố "(?)"),
 * đơn vị lấy theo đơn vị xuất hiện nhiều nhất, ghi chú tách theo dấu phẩy và gắn vào đúng món.
 */
export function buildPrepList(orders: Order[]): { dishes: PrepDish[]; zones: PrepZone[] } {
  const dishes = new Map<
    string,
    { name: string; qty: number; units: Map<string, number>; notes: Map<string, number>; unsure: number }
  >();
  const zones = new Map<string, PrepZone>();
  const zoneAliases = buildZoneAliases(orders.map((o) => o.buildingOrTable));

  for (const order of orders) {
    let orderQty = 0;
    for (const item of order.items) {
      const key = normalizeDishKey(item.name);
      if (!key) continue;
      const entry =
        dishes.get(key) ??
        { name: tidyDishName(item.name.replace(/\s*\(\?\)\s*$/, "")), qty: 0, units: new Map(), notes: new Map(), unsure: 0 };
      entry.qty += item.qty;
      orderQty += item.qty;
      const unit = item.unit?.trim().toLowerCase();
      if (unit) entry.units.set(unit, (entry.units.get(unit) ?? 0) + item.qty);

      const unsure = item.confidence < 0.75 || item.name.endsWith("(?)");
      if (unsure) entry.unsure += item.qty;
      for (const raw of (item.note ?? "").split(/[,;]/)) {
        const note = tidyNote(raw);
        if (!note || UNSURE_NOTE.test(note)) continue;
        entry.notes.set(note, (entry.notes.get(note) ?? 0) + item.qty);
      }
      dishes.set(key, entry);
    }
    const zoneName = canonicalZone(order.buildingOrTable, zoneAliases) || "Điểm giao chung";
    const zone = zones.get(zoneName) ?? { zone: zoneName, orders: 0, qty: 0 };
    zone.orders += 1;
    zone.qty += orderQty;
    zones.set(zoneName, zone);
  }

  const round = (n: number) => Number(n.toFixed(2));
  return {
    dishes: Array.from(dishes.entries())
      .map(([key, d]) => ({
        key,
        name: d.name,
        qty: round(d.qty),
        unit: Array.from(d.units.entries()).sort((a, b) => b[1] - a[1])[0]?.[0],
        notes: Array.from(d.notes.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([label, qty]) => ({ label, qty: round(qty) })),
        unsureQty: round(d.unsure),
      }))
      .sort((a, b) => b.qty - a.qty),
    zones: Array.from(zones.values())
      .map((z) => ({ ...z, qty: round(z.qty) }))
      .sort((a, b) => b.orders - a.orders),
  };
}

/* ---------- Giờ giao hàng ---------- */

const QUALIFIER: Record<string, DeliveryTime["qualifier"]> = {
  trước: "BEFORE", truoc: "BEFORE", "chậm nhất": "BEFORE",
  sau: "AFTER",
  tầm: "ABOUT", tam: "ABOUT", khoảng: "ABOUT", khoang: "ABOUT", "tầm khoảng": "ABOUT",
};

/**
 * Đọc giờ giao trong comment: "trước 11h45", "lúc 18h", "tầm 5h chiều", "12:30", "11g30".
 * "2 hộp" không bị nhầm vì chữ h phải dính liền con số.
 */
const TIME_IN_TEXT =
  /(?:(trước|truoc|sau|tầm khoảng|tầm|tam|khoảng|khoang|chậm nhất|lúc|luc)\s+)?(?<![\p{L}\p{N}.,/])(\d{1,2})(?:h|g|:|\s?giờ)(\d{2})?(?:p|\s?phút)?(?![\p{L}\p{N}])(?:\s*(sáng|trưa|chiều|chieu|tối|toi))?/giu;

export function extractDeliveryTime(text?: string): DeliveryTime | undefined {
  if (!text) return undefined;
  for (const m of text.matchAll(TIME_IN_TEXT)) {
    let hour = Number(m[2]);
    const minute = m[3] ? Number(m[3]) : 0;
    if (hour > 23 || minute > 59) continue;
    const period = m[4]?.toLowerCase();
    if (period && /chi|tố|toi/.test(period) && hour < 12) hour += 12;
    if (period === "trưa" && hour < 5) hour += 12;
    // Không ghi buổi: "2h", "5h30" với quán ăn gần như luôn là buổi chiều
    if (!period && hour >= 1 && hour <= 6) hour += 12;
    const word = m[1]?.toLowerCase();
    return {
      time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      qualifier: word ? QUALIFIER[word] : undefined,
      source: "COMMENT",
    };
  }
  return undefined;
}

export function formatDeliveryTime(dt: DeliveryTime): string {
  const prefix =
    dt.qualifier === "BEFORE" ? "Trước " : dt.qualifier === "AFTER" ? "Sau " : dt.qualifier === "ABOUT" ? "Tầm " : "";
  return `${prefix}${dt.time}`;
}
