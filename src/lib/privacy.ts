import type { DeliveryContact, PrivacyMaskResult } from "@/types/khop";

/**
 * Privacy-by-Design Module (Client-Side PII Masking)
 * Runs BEFORE sending any user text to Gemini AI.
 * Masks Vietnamese phone numbers AND sensitive private residence details
 * (room numbers, apartment units, floor+room, alley house numbers) while
 * PRESERVING public drop-off zones (Rào cổng, Cổng chính/sau, Sảnh, Khu, Tòa, Block, Lễ tân).
 */

const VN_PHONE_REGEX = /(?<!\d)(0[35789])([\s.-]?\d){8}(?!\d)/g;

// Matches diverse Vietnamese private unit / floor+room / alley house patterns:
// - "P.1204", "P1204", "phòng 405B", "căn 08.12", "căn hộ 1502"
// - "tầng 12 phòng 04", "lầu 5 p.502", "tầng 18 căn 05"
// - "S2.05-1208", "BA4-305", "T3-1805", "A12-05"
// - "hẻm 45/12/3", "số nhà 12B"
const SENSITIVE_LOCATION_REGEX =
  /\b(?:(?:tầng|tang|lầu|lau)\s*\d{1,2}\s*[-,]?\s*(?:phòng|phong|căn|can|p\.?)\s*\d{2,4}[A-Za-z]?|(?:phòng|phong|căn\s*hộ|can\s*ho|căn|can|p\.)\s*\d{2,4}(?:\.\d{1,2})?[A-Za-z]?|\bP\d{3,4}[A-Za-z]?|[A-Z]{1,2}\d?(?:\.\d{2})?[.-]\d{3,4}[A-Za-z]?|(?:hẻm|hem|số\s*nhà|so\s*nha)\s*\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)*)\b/gi;

export function maskPIIBeforeAI(rawText: string): PrivacyMaskResult {
  const tokenMap: Record<string, string> = {};
  let phoneCount = 0;
  let roomCount = 0;

  let maskedText = rawText.replace(VN_PHONE_REGEX, (match) => {
    phoneCount += 1;
    const token = `[PHONE_MASKED_${phoneCount}]`;
    tokenMap[token] = match.trim();
    return token;
  });

  maskedText = maskedText.replace(SENSITIVE_LOCATION_REGEX, (match) => {
    roomCount += 1;
    const token = `[UNIT_MASKED_${roomCount}]`;
    tokenMap[token] = match.trim();
    return token;
  });

  return {
    maskedText,
    tokenMap,
    phoneCount,
    roomCount,
    totalMasked: phoneCount + roomCount,
  };
}

export function unmaskPIIOnClient(
  text: string,
  tokenMap: Record<string, string>
): string {
  let result = text;
  for (const [token, original] of Object.entries(tokenMap)) {
    result = result.split(token).join(original);
  }
  return result;
}

/**
 * Masks sensitive unit/floor/phone strings for UI preview (e.g. "0912***678", "Tầ**5")
 */
export function maskForDisplay(value: string, type: "phone" | "room"): string {
  if (!value) return "";
  if (type === "phone") {
    const digits = value.replace(/\D/g, "");
    if (digits.length < 7) return "***";
    return `${digits.slice(0, 4)}***${digits.slice(-3)}`;
  }
  const trimmed = value.trim();
  if (trimmed.length <= 3) return "***";
  return `${trimmed.slice(0, 2)}***${trimmed.slice(-1)}`;
}

/** Tách phòng/tầng/hẻm và SĐT từ một comment gốc (chạy trên trình duyệt người bán). */
export function extractDeliveryContact(comment: string): DeliveryContact | undefined {
  const { tokenMap } = maskPIIBeforeAI(comment);
  const phones: string[] = [];
  const rooms: string[] = [];
  for (const [token, original] of Object.entries(tokenMap)) {
    if (token.startsWith("[PHONE_MASKED_")) phones.push(original.trim());
    else rooms.push(original.trim());
  }
  if (phones.length === 0 && rooms.length === 0) return undefined;
  return {
    phone: phones[0],
    room: rooms.length > 0 ? rooms.join(", ") : undefined,
  };
}

/**
 * Server chỉ lưu comment đã che PII. Trên trình duyệt người bán, khôi phục lại
 * bản gốc và thông tin giao hàng (phòng, SĐT) — dữ liệu gốc không rời khỏi máy người bán.
 */
export function restoreOriginalComments<
  T extends { rawComment?: string; delivery?: DeliveryContact }
>(orders: T[], tokenMap: Record<string, string>): T[] {
  return orders.map((o) => {
    if (!o.rawComment) return o;
    const original = unmaskPIIOnClient(o.rawComment, tokenMap);
    return { ...o, rawComment: original, delivery: extractDeliveryContact(original) };
  });
}
