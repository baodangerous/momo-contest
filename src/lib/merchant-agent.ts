import type { AgentAnalysisMeta, MerchantProfileId } from "@/types/khop";

export interface MerchantMenuItem {
  name: string;
  keywords: string[];
  unitPrice: number;
  defaultUnit: string;
  allowedUnits?: string[];
}

export interface MerchantProfile {
  id: Exclude<MerchantProfileId, "AUTO">;
  name: string;
  shortLabel: string;
  venueHint: string;
  defaultUnit: string;
  keywords: string[];
  menu: MerchantMenuItem[];
  sampleComments: string;
}

export const MERCHANT_PROFILES: Record<
  Exclude<MerchantProfileId, "AUTO">,
  MerchantProfile
> = {
  FOOD_BOX: {
    id: "FOOD_BOX",
    name: "Quán Cơm & Đồ ăn KTX / Chung cư",
    shortLabel: "Cơm / Đồ ăn",
    venueHint: "Sảnh chung cư, Rào cổng KTX, Block",
    defaultUnit: "phần",
    keywords: [
      "sườn",
      "cơm",
      "sbc",
      "bún đậu",
      "mì trộn",
      "ốp la",
      "canh chua",
      "phở",
      "bánh mì",
      "hộp",
      "phần",
      "suất",
      "mẹt",
      "ổ",
    ],
    menu: [
      { name: "Sườn bì chả", keywords: ["sườn bì chả", "sbc", "suon bi cha"], unitPrice: 45000, defaultUnit: "hộp" },
      { name: "Sườn đặc biệt", keywords: ["sườn đặc biệt", "đặc biệt"], unitPrice: 55000, defaultUnit: "hộp" },
      { name: "Sườn chả", keywords: ["sườn chả", "cơm sườn chả"], unitPrice: 45000, defaultUnit: "hộp" },
      { name: "Sườn bì", keywords: ["sườn bì", "cơm sườn", "suon bi"], unitPrice: 40000, defaultUnit: "hộp" },
      { name: "Bún đậu đầy đủ", keywords: ["bún đậu", "bun dau"], unitPrice: 45000, defaultUnit: "mẹt" },
      { name: "Mì trộn tóp mỡ", keywords: ["mì trộn", "mi tron"], unitPrice: 35000, defaultUnit: "phần" },
      { name: "Bánh cuốn", keywords: ["bánh cuốn", "banh cuon", "bánh hỏi", "banh hoi"], unitPrice: 25000, defaultUnit: "phần" },
      { name: "Bánh ướt", keywords: ["bánh ướt", "banh uot"], unitPrice: 25000, defaultUnit: "phần" },
      { name: "Bánh dày", keywords: ["bánh dày", "banh day"], unitPrice: 15000, defaultUnit: "cái" },
      { name: "Phở trộn", keywords: ["phở trộn", "pho tron"], unitPrice: 30000, defaultUnit: "phần" },
      { name: "Bún trộn / mắm nêm", keywords: ["bún mắm nêm", "bun mam nem", "bún trộn", "bun tron", "bún chay", "bun chay", "bún bò", "bun bo", "bún thịt", "bun thit"], unitPrice: 25000, defaultUnit: "phần" },
      { name: "Bánh full topping", keywords: ["full topping", "bánh full"], unitPrice: 25000, defaultUnit: "phần" },
      { name: "Bánh mì thịt", keywords: ["bánh mì", "banh mi"], unitPrice: 25000, defaultUnit: "ổ" },
      { name: "Trứng ốp la", keywords: ["ốp la", "op la"], unitPrice: 10000, defaultUnit: "cái" },
      { name: "Canh chua", keywords: ["canh chua"], unitPrice: 15000, defaultUnit: "tô" },
      { name: "Nem chua rán", keywords: ["nem chua", "thêm nem"], unitPrice: 15000, defaultUnit: "phần" },
      { name: "Trà tắc", keywords: ["trà tắc"], unitPrice: 15000, defaultUnit: "ly" },
      { name: "Trà đào", keywords: ["trà đào"], unitPrice: 20000, defaultUnit: "ly" },
    ],
    sampleComments: `Mèo Ú: Sảnh S2 tầng 12 phòng 1204 cho 1 hộp sườn bì chả + 1 trứng ốp la, không hành, sdt 0912345678
Minh Khôi: Rào cổng sau Khu B phòng 405 lấy 2 hộp sườn bì ít cơm nhé 0987654321
Hà Linh: Hàng rào Khu A lầu 4 p.408 1 mẹt bún đậu đầy đủ + 1 ly trà đào
Tuấn Anh: Block C cho 2 ổ bánh mì thịt + 1 phần đặc biệt như cũ (không rõ trứng)`,
  },

  DRINK_CAFE: {
    id: "DRINK_CAFE",
    name: "Quán Trà sữa, Cà phê & Đồ uống",
    shortLabel: "Trà sữa / Cafe",
    venueHint: "Quầy nước, Văn phòng, KTX",
    defaultUnit: "ly",
    keywords: [
      "trà sữa",
      "cà phê",
      "bạc xỉu",
      "matcha",
      "trà đào",
      "sữa tươi",
      "size l",
      "size m",
      "ít đá",
      "đường",
      "ly",
      "cốc",
      "chai",
    ],
    menu: [
      { name: "Trà sữa trân châu", keywords: ["trà sữa", "ts trân châu", "tra sua"], unitPrice: 30000, defaultUnit: "ly" },
      { name: "Matcha latte", keywords: ["matcha", "trà xanh"], unitPrice: 38000, defaultUnit: "ly" },
      { name: "Bạc xỉu", keywords: ["bạc xỉu", "bac xiu"], unitPrice: 28000, defaultUnit: "ly" },
      { name: "Cà phê sữa đá", keywords: ["cà phê sữa", "cafe sữa", "cf sữa", "cà phê"], unitPrice: 25000, defaultUnit: "ly" },
      { name: "Trà đào cam sả", keywords: ["trà đào", "tra dao"], unitPrice: 32000, defaultUnit: "ly" },
      { name: "Sữa đậu nành nhà nấu", keywords: ["đậu nành", "sữa hạt"], unitPrice: 22000, defaultUnit: "chai" },
      { name: "Nước ép cam tươi", keywords: ["nước ép", "ép cam", "cam ép"], unitPrice: 35000, defaultUnit: "chai" },
    ],
    sampleComments: `Lan Anh: Lễ tân trệt lấy 2 ly trà sữa trân châu size L 50% đường ít đá, sdt 0912000111
Quốc Bảo: Sảnh S2 tầng 9 p.0903 cho 3 ly cà phê sữa đá không đường
Ngọc Mai: Rào cổng sau Khu B 2 chai sữa đậu nành + 1 ly matcha latte size L ít đá
Diệu Nhi: Block C p.1105 lấy 1 ly như hôm qua nhé (không rõ size)`,
  },

  FRUIT_PRODUCE: {
    id: "FRUIT_PRODUCE",
    name: "Gom Trái cây, Nông sản & Đặc sản",
    shortLabel: "Trái cây / Kg",
    venueHint: "Chợ cư dân, Gom chuyến quê",
    defaultUnit: "kg",
    keywords: [
      "sầu riêng",
      "chôm chôm",
      "xoài",
      "bơ",
      "dừa",
      "măng cụt",
      "rau",
      "kg",
      "ký",
      "cân",
      "nửa ký",
      "lạng",
      "trái",
      "quả",
      "thùng",
      "bó",
    ],
    menu: [
      { name: "Sầu riêng Ri6", keywords: ["sầu riêng", "ri6", "sau rieng"], unitPrice: 110000, defaultUnit: "kg" },
      { name: "Măng cụt Lái Thiêu", keywords: ["măng cụt", "mang cut"], unitPrice: 75000, defaultUnit: "kg" },
      { name: "Chôm chôm nhãn", keywords: ["chôm chôm", "chom chom"], unitPrice: 45000, defaultUnit: "kg" },
      { name: "Bơ sáp Đắk Lắk", keywords: ["bơ sáp", "bơ", "bo sap"], unitPrice: 55000, defaultUnit: "kg" },
      { name: "Dừa xiêm Bến Tre", keywords: ["dừa xiêm", "dừa tươi", "dừa"], unitPrice: 18000, defaultUnit: "trái" },
      { name: "Rau sạch Đà Lạt", keywords: ["rau muống", "rau cải", "rau sạch", "rau"], unitPrice: 15000, defaultUnit: "bó" },
      { name: "Sữa tươi TH nguyên thùng", keywords: ["thùng sữa", "sữa th"], unitPrice: 320000, defaultUnit: "thùng" },
    ],
    sampleComments: `Chị Hằng: Sảnh S2 tầng 15 căn 1508 gom 2.5kg sầu riêng Ri6 chín cây, gọi 0909555666
Bố Gấu: Cổng bảo vệ lấy 1 ký rưỡi măng cụt + nửa ký chôm chôm nhãn
Mẹ Bắp: Tháp B lầu 6 p.0602 5 trái dừa xiêm + 2 bó rau sạch Đà Lạt, sdt 0988111222
Cô Ba: Sảnh S1 cho 1 thùng sữa TH + ít bơ như đợt trước (không rõ mấy ký)`,
  },

  SNACK_GROCERY: {
    id: "SNACK_GROCERY",
    name: "Ăn vặt, Khô & Tạp hóa KTX",
    shortLabel: "Ăn vặt / Hũ",
    venueHint: "KTX ĐHQG, Khu trọ sinh viên",
    defaultUnit: "gói",
    keywords: [
      "khô gà",
      "bánh tráng",
      "btt",
      "trứng vịt lộn",
      "sữa chua",
      "mì gói",
      "hũ",
      "bịch",
      "gói",
      "lốc",
      "vỉ",
      "chục",
      "combo",
      "set",
    ],
    menu: [
      { name: "Khô gà lá chanh", keywords: ["khô gà", "kho ga"], unitPrice: 65000, defaultUnit: "hũ" },
      { name: "Bánh tráng trộn", keywords: ["bánh tráng", "btt"], unitPrice: 25000, defaultUnit: "bịch" },
      { name: "Trứng vịt lộn", keywords: ["vịt lộn", "trứng lộn"], unitPrice: 7000, defaultUnit: "quả" },
      { name: "Sữa chua Vinamilk", keywords: ["sữa chua", "sua chua"], unitPrice: 28000, defaultUnit: "lốc" },
      { name: "Mì ly ăn liền", keywords: ["mì ly", "mì gói"], unitPrice: 12000, defaultUnit: "ly" },
      { name: "Combo ăn vặt đêm KTX", keywords: ["combo", "set ăn vặt"], unitPrice: 79000, defaultUnit: "combo" },
    ],
    sampleComments: `Bé Na: Hàng rào Khu A phòng 204 lấy 2 hũ khô gà lá chanh + 3 bịch bánh tráng trộn, sdt 0389123456
Gia Huy: Tòa BA4 tầng 5 p.509 cho 1 chục trứng vịt lộn + 2 lốc sữa chua
Thanh Trúc: Rào cổng 2 lấy 1 combo ăn vặt đêm KTX giao gấp 0933888999
Hải Đăng: Nhà E2 cho 2 gói đồ ăn vặt như cũ nhé?`,
  },
};

/**
 * Classifies the most likely merchant profile from raw text using weighted keyword scoring.
 */
export function detectMerchantProfile(
  rawText: string,
  preferred: MerchantProfileId = "AUTO"
): AgentAnalysisMeta {
  if (preferred !== "AUTO") {
    const p = MERCHANT_PROFILES[preferred];
    return {
      profileId: p.id,
      profileName: p.name,
      venueHint: p.venueHint,
      detectedUnits: extractAllUnitsMentioned(rawText, p.defaultUnit),
      autoDetected: false,
    };
  }

  const lower = rawText.toLowerCase();
  let bestId: Exclude<MerchantProfileId, "AUTO"> = "FOOD_BOX";
  let bestScore = -1;

  for (const profile of Object.values(MERCHANT_PROFILES)) {
    let score = 0;
    for (const kw of profile.keywords) {
      if (lower.includes(kw)) score += kw.length > 3 ? 3 : 1.5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = profile.id;
    }
  }

  const winner = MERCHANT_PROFILES[bestId];
  return {
    profileId: winner.id,
    profileName: winner.name,
    venueHint: winner.venueHint,
    detectedUnits: extractAllUnitsMentioned(rawText, winner.defaultUnit),
    autoDetected: true,
  };
}

const KNOWN_UNITS = [
  "kg",
  "ký",
  "cân",
  "lạng",
  "thùng",
  "lốc",
  "chục",
  "tá",
  "hũ",
  "bịch",
  "gói",
  "chai",
  "ly",
  "cốc",
  "hộp",
  "phần",
  "suất",
  "mẹt",
  "tô",
  "ổ",
  "trái",
  "quả",
  "bó",
  "vỉ",
  "combo",
  "set",
  "cái",
];

function normalizeUnit(u: string): string {
  const lower = u.toLowerCase().trim();
  if (lower === "ký" || lower === "cân") return "kg";
  if (lower === "cốc") return "ly";
  return lower;
}

export function extractAllUnitsMentioned(
  text: string,
  fallbackUnit: string
): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const u of KNOWN_UNITS) {
    const re = new RegExp(`(?:\\d|nửa|một|hai|ba|bốn|năm)\\s*${u}\\b`, "i");
    if (re.test(lower)) {
      found.add(normalizeUnit(u));
    }
  }
  if (found.size === 0) found.add(fallbackUnit);
  return Array.from(found);
}

/**
 * Extracts Vietnamese decimal/fractional quantity & selling unit near a dish mention.
 * Supports: "2.5kg", "1,5 ký", "1 ký rưỡi" (1.5 kg), "nửa ký" (0.5 kg),
 * "1 chục" (10 quả/cái), "2 lốc", "3 ly", "2 hũ", "5 trái".
 */
export function extractQtyAndUnit(
  snippet: string,
  defaultUnit: string
): { qty: number; unit: string; multiplierNote?: string } {
  const lower = snippet.toLowerCase();

  // "nửa ký" / "nửa kg" / "0.5kg"
  if (/nửa\s*(?:kg|ký|cân)/i.test(lower)) {
    return { qty: 0.5, unit: "kg" };
  }

  // "1 ký rưỡi" / "2 kg rưỡi"
  const halfMore = lower.match(/(\d+|một|hai|ba)\s*(kg|ký|cân)\s*rưỡi/i);
  if (halfMore) {
    const base = wordOrDigitToNum(halfMore[1]);
    return { qty: base + 0.5, unit: "kg" };
  }

  // "1 chục" (10), "1 tá" (12)
  const dozen = lower.match(/(\d+|một|hai|ba)\s*(chục|tá)/i);
  if (dozen) {
    const base = wordOrDigitToNum(dozen[1]);
    const mult = dozen[2] === "chục" ? 10 : 12;
    return {
      qty: base * mult,
      unit: defaultUnit === "quả" ? "quả" : "cái",
      multiplierNote: `${base} ${dozen[2]}`,
    };
  }

  // Decimal or integer + explicit unit (e.g. "2.5kg", "1,5 ký", "3 ly", "2 hũ", "5 trái")
  const explicitUnitRe = new RegExp(
    `(\\d+(?:[.,]\\d+)?|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\\s*(${KNOWN_UNITS.join("|")})\\b`,
    "i"
  );
  const explicitMatch = lower.match(explicitUnitRe);
  if (explicitMatch) {
    const rawNum = wordOrDigitToNum(explicitMatch[1]);
    const rawUnit = normalizeUnit(explicitMatch[2]);
    if (rawUnit === "lạng") {
      return { qty: Number((rawNum * 0.1).toFixed(2)), unit: "kg" };
    }
    return { qty: rawNum, unit: rawUnit };
  }

  // Plain number without explicit unit
  const plainNum = lower.match(/\b(\d+(?:[.,]\d+)?|một|hai|ba|bốn|năm)\b/);
  if (plainNum) {
    return { qty: wordOrDigitToNum(plainNum[1]), unit: defaultUnit };
  }

  return { qty: 1, unit: defaultUnit };
}

function wordOrDigitToNum(token: string): number {
  const clean = token.trim().toLowerCase().replace(",", ".");
  const parsed = Number(clean);
  if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  const map: Record<string, number> = {
    một: 1,
    hai: 2,
    ba: 3,
    bốn: 4,
    năm: 5,
    sáu: 6,
    bảy: 7,
    tám: 8,
    chín: 9,
    mười: 10,
  };
  return map[clean] ?? 1;
}

/**
 * Builds a tailored Gemini 2.0 Flash system prompt for the detected merchant profile & units.
 */
export function buildAgentGeminiPrompt(
  profile: MerchantProfile,
  maskedText: string,
  options: { hasImage?: boolean } = {}
): string {
  const imageRule = options.hasImage
    ? `\n5. Đầu vào có ảnh chụp màn hình nhóm chat: với mỗi đơn, trả thêm "sourceBox": [ymin, xmin, ymax, xmax] là khung bao quanh comment của khách đó trong ảnh, chuẩn hóa 0–1000.`
    : "";
  const boxField = options.hasImage ? `,"sourceBox":[120,40,210,960]` : "";
  const menuList = profile.menu
    .map((m) => `- ${m.name}: ${m.unitPrice}đ / ${m.defaultUnit}`)
    .join("\n");

  return `Bạn là AI Agent chuyên bóc đơn cho loại hình: "${profile.name}" (địa điểm phổ biến: ${profile.venueHint}).
Thực đơn & đơn giá tham khảo:
${menuList}

Quy tắc bắt buộc:
1. Các token [PHONE_MASKED_*] và [UNIT_MASKED_*] là PII đã ẩn danh — bỏ qua, CHỈ giữ điểm nhận công khai (VD: "Sảnh S2", "Rào cổng sau Khu B", "Hàng rào Khu A", "Block C", "Lễ tân trệt", "Cổng bảo vệ").
2. Nhận diện chính xác số lượng thập phân & đơn vị bán theo từng loại hàng: VD "2.5kg" -> qty: 2.5, unit: "kg"; "nửa ký" -> qty: 0.5, unit: "kg"; "1 chục" -> qty: 10, unit: "quả"; "2 ly size L" -> qty: 2, unit: "ly", note: "Size L" (+5000đ/ly); "2 hũ" -> qty: 2, unit: "hũ".
3. Nếu câu mơ hồ ("như cũ", "không rõ", "ít bơ"), đặt confidence < 0.75 để chủ bán kiểm tra.
4. Với mỗi đơn, trả "rawComment" là nguyên văn comment của khách đó (giữ nguyên các token [*_MASKED_*]) để người bán đối chiếu.${imageRule}
Trả về JSON array:
[{"customerAlias":"Tên","buildingOrTable":"Điểm nhận","rawComment":"Nguyên văn comment","items":[{"name":"Tên món","qty":1.5,"unit":"kg","unitPrice":110000,"note":"","confidence":0.95}]${boxField}}]

Đầu vào: ${maskedText}`;
}

