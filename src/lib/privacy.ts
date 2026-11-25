import type { PrivacyMaskResult } from "@/types/khop";

/**
 * Privacy-by-Design Module (Client-Side PII Masking)
 * Runs BEFORE sending any user text to Gemini AI.
 * Replaces Vietnamese 10-digit phone numbers and sensitive apartment/room numbers
 * with reversible tokens while preserving building lobby tags (S1, S2, S3).
 */

const VN_PHONE_REGEX = /(?<!\d)(0[35789])([\s.-]?\d){8}(?!\d)/g;

// Matches explicit apartment/room patterns: "P1204", "P.1204", "phòng 1204", "căn 08.12", "S2.05-1208", "Tầng 12 phòng 04"
const SENSITIVE_ROOM_REGEX =
  /\b(?:(?:phòng|phong|căn|can|p\.?)\s*\d{3,4}[A-Za-z]?|[A-Z]\d?[.-]\d{3,4})\b/gi;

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

  maskedText = maskedText.replace(SENSITIVE_ROOM_REGEX, (match) => {
    roomCount += 1;
    const token = `[ROOM_MASKED_${roomCount}]`;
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
 * Masks sensitive room/phone strings for UI preview (e.g. "0912***678", "P.12**")
 */
export function maskForDisplay(value: string, type: "phone" | "room"): string {
  if (!value) return "";
  if (type === "phone") {
    const digits = value.replace(/\D/g, "");
    if (digits.length < 7) return "***";
    return `${digits.slice(0, 4)}***${digits.slice(-3)}`;
  }
  if (value.length <= 2) return "**";
  return `${value.slice(0, 2)}**${value.slice(-1)}`;
}

