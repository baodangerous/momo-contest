#!/usr/bin/env node
/**
 * MoMo Khớp AI — High-Volume Realistic Vietnamese Dataset Generator
 * Generates noisy Condo/Dorm comments (with synthetic PII for masking tests),
 * Counter voice transcripts, and SePay/Casso/MoMo webhook payloads.
 *
 * Privacy-by-Design: Uses 100% synthetic names/phones/rooms (compliant with
 * Vietnam Decree 13/2023/ND-CP) combined with authentic Vietnamese food menus,
 * condo building codes, slang, abbreviations, and typos.
 *
 * Usage: node scripts/generate-dataset.mjs --count=500
 */

import fs from "node:fs";
import path from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);
const CONDO_COUNT = Number(args.count || 300);
const COUNTER_COUNT = Number(args.counter || 100);

const ALIASES = [
  "Mèo Ú", "Bố Gấu", "Mẹ Bắp", "Minh Khôi", "Hà Linh", "Tuấn Anh", "Ngọc Mai",
  "Hoàng Nam", "Thảo Vy", "Anh Đức", "Chị Hằng", "Bé Na", "Quốc Bảo", "Phương Trinh",
  "Gia Huy", "Khánh An", "Văn Tùng", "Lan Anh", "Nhật Minh", "Thanh Trúc",
  "Hải Đăng", "Kim Ngân", "Trung Kiên", "Diệu Nhi", "Phúc Thịnh", "Yến Nhi",
  "Cư dân S2", "Phòng Góc", "Chú Tư", "Cô Ba", "Huy Cận", "Tuyết Mai"
];

const BANK_SENDERS = [
  "NGUYEN THI HOA", "LE MINH KHOI", "TRAN VAN HUNG", "PHAM NGOC MAI",
  "VO HOANG NAM", "DANG THAO VY", "BUI ANH DUC", "DO QUOC BAO",
  "NGUYEN GIA HUY", "HOANG LAN ANH", "TRUONG NHAT MINH", "VU THANH TRUC"
];

const BUILDINGS = [
  "Sảnh S1",
  "Sảnh S2",
  "Block C",
  "Tháp B",
  "Lễ tân trệt",
  "Cổng bảo vệ",
];
const KTX_BUILDINGS = [
  "Cổng chính Khu B",
  "Rào cổng sau Khu B",
  "Hàng rào Khu A",
  "Tòa BA4",
  "Nhà E2",
  "Rào cổng 2",
];

const CONDO_MENUS = [
  {
    category: "com_tam",
    dishes: [
      { raw: ["sườn bì chả", "sbc", "suon bi cha"], name: "Sườn bì chả", price: 45000 },
      { raw: ["sườn bì", "cơm sườn bì", "suon bi"], name: "Sườn bì", price: 40000 },
      { raw: ["sườn chả", "cơm sườn chả"], name: "Sườn chả", price: 45000 },
      { raw: ["đặc biệt", "phần đặc biệt", "sườn đặc biệt"], name: "Sườn đặc biệt", price: 55000 },
    ],
    addons: [
      { raw: ["trứng ốp la", "ốp la", "op la"], name: "Trứng ốp la", price: 10000 },
      { raw: ["canh chua", "1 canh chua"], name: "Canh chua", price: 15000 },
      { raw: ["trà tắc", "ly trà tắc"], name: "Trà tắc", price: 15000 },
    ],
  },
  {
    category: "ktx_an_vat",
    dishes: [
      { raw: ["bún đậu đầy đủ", "bún đậu tá lả", "bun dau"], name: "Bún đậu đầy đủ", price: 45000 },
      { raw: ["trà sữa trân châu", "ts trân châu", "tra sua"], name: "Trà sữa trân châu", price: 30000 },
      { raw: ["bánh tráng trộn", "btt"], name: "Bánh tráng trộn", price: 25000 },
      { raw: ["mì trộn tóp mỡ", "mi tron"], name: "Mì trộn tóp mỡ", price: 35000 },
    ],
    addons: [
      { raw: ["nem chua rán", "thêm nem"], name: "Nem chua rán", price: 15000 },
      { raw: ["trà đào", "ly trà đào"], name: "Trà đào", price: 20000 },
    ],
  },
];

const NOTES = [
  "không hành", "ko hành", "ít cơm", "ít mỡ", "nhiều nước mắm",
  "để riêng nước chấm", "giao gấp", "không ớt", ""
];

const AMBIGUOUS_PHRASES = [
  "như cũ nha shop (không rõ có trứng ko)",
  "1 phần giống hôm qua nhé?",
  "lấy 1 suất thêm gì ngon ngon",
];

const COUNTER_PHRASES = [
  "Bàn {t}, hai tô tái, một trà đá",
  "Bàn {t}, 1 phở đặc biệt, 2 trà đá, 1 quẩy nóng",
  "Bàn {t}, ba tô phở gà, hai nước ngọt",
  "Bàn {t}, 2 tái, 1 đặc biệt, 2 quẩy nóng",
  "Bàn {t}, một tô tái không hành, một trà đá",
];

// Deterministic PRNG so datasets are reproducible
let seed = 20260526;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;

function syntheticPhone() {
  const prefixes = ["090", "091", "093", "098", "038", "086", "070"];
  const num = `${pick(prefixes)}${randInt(1000000, 9999999)}`;
  const fmt = rand();
  if (fmt < 0.35) return `${num.slice(0, 4)}.${num.slice(4, 7)}.${num.slice(7)}`;
  if (fmt < 0.65) return `${num.slice(0, 4)} ${num.slice(4, 7)} ${num.slice(7)}`;
  return num;
}

function syntheticRoom() {
  const floor = randInt(2, 18);
  const unit = String(randInt(1, 18)).padStart(2, "0");
  const roomNum = `${floor}${unit}`;
  const style = rand();
  if (style < 0.25) return `tầng ${floor} phòng ${roomNum}`;
  if (style < 0.48) return `lầu ${floor} p.${roomNum}`;
  if (style < 0.68) return `P.${roomNum}`;
  if (style < 0.85) return `căn ${roomNum}`;
  return `hẻm ${randInt(12, 95)}/${randInt(2, 24)}`;
}

function generateCondoDataset(count, mode = "com_tam") {
  const menu = CONDO_MENUS.find((m) => m.category === mode) || CONDO_MENUS[0];
  const buildingPool = mode === "ktx_an_vat" ? KTX_BUILDINGS : BUILDINGS;
  const records = [];

  for (let i = 0; i < count; i++) {
    const alias = pick(ALIASES);
    const building = pick(buildingPool);
    const includePhone = rand() < 0.55;
    const includeRoom = rand() < 0.65;
    const isAmbiguous = rand() < 0.14;

    const qty = rand() < 0.7 ? 1 : rand() < 0.9 ? 2 : 3;
    const dish = pick(menu.dishes);
    const dishText = pick(dish.raw);
    const addon = rand() < 0.45 ? pick(menu.addons) : null;
    const note = pick(NOTES);

    const phone = includePhone ? syntheticPhone() : null;
    const room = includeRoom ? syntheticRoom() : null;

    let commentBody = "";
    if (isAmbiguous) {
      commentBody = `${building}${room ? ` ${room}` : ""} cho ${pick(AMBIGUOUS_PHRASES)}${phone ? ` sdt ${phone}` : ""}`;
    } else {
      const parts = [
        `${building}${room ? ` ${room}` : ""}`,
        `lấy ${qty} ${dishText}`,
        addon ? `+ 1 ${pick(addon.raw)}` : "",
        note ? `${note}` : "",
        phone ? `gọi ${phone}` : "",
      ].filter(Boolean);
      commentBody = parts.join(" ");
    }

    records.push({
      id: `ds-${mode}-${i + 1}`,
      alias,
      building,
      comment: `${alias}: ${commentBody}`,
      hasPhone: Boolean(phone),
      hasRoom: Boolean(room),
      expectedAmbiguous: isAmbiguous,
      expectedAmount: dish.price * qty + (addon ? addon.price : 0),
    });
  }

  return records;
}

function generateCounterDataset(count) {
  const records = [];
  for (let i = 0; i < count; i++) {
    const table = randInt(1, 20);
    const transcript = pick(COUNTER_PHRASES).replace("{t}", String(table));
    records.push({
      id: `ds-counter-${i + 1}`,
      table: `Bàn ${table}`,
      transcript,
    });
  }
  return records;
}

function generateWebhookStorm(orderCodes) {
  return orderCodes.map((entry, idx) => {
    const r = rand();
    const senderName = pick(BANK_SENDERS);
    const cleanCode = entry.orderCode.replace("#", "");
    let scenario = "EXACT";
    let amount = entry.amount;

    if (r < 0.65) {
      scenario = "EXACT";
      amount = entry.amount;
    } else if (r < 0.85) {
      scenario = "SHORTFALL";
      amount = Math.max(5000, entry.amount - pick([10000, 15000, 20000]));
    } else if (r < 0.95) {
      scenario = "OVERPAYMENT";
      amount = entry.amount + pick([5000, 10000]);
    } else {
      scenario = "UNMATCHED";
      amount = pick([45000, 55000, 80000]);
    }

    const memo =
      scenario === "UNMATCHED"
        ? `${senderName} CHUYEN TIEN AN TRUA`
        : `${senderName} CK ${rand() < 0.5 ? cleanCode : cleanCode.replace("-", "")}`;

    return {
      provider: idx % 2 === 0 ? "SEPAY" : "CASSO",
      scenario,
      orderCode: scenario === "UNMATCHED" ? undefined : entry.orderCode,
      transferAmount: amount,
      content: memo,
      senderName,
      referenceCode: `BENCH-TX-${Date.now()}-${idx}`,
    };
  });
}

const outDir = path.resolve(process.cwd(), "data");
fs.mkdirSync(outDir, { recursive: true });

const condoComTam = generateCondoDataset(CONDO_COUNT, "com_tam");
const ktxAnVat = generateCondoDataset(100, "ktx_an_vat");
const counterVoice = generateCounterDataset(COUNTER_COUNT);
const sampleWebhookCodes = condoComTam.slice(0, 60).map((r, i) => ({
  orderCode: `#${r.building.replace("Sảnh ", "")}-${String(i + 1).padStart(2, "0")}`,
  amount: r.expectedAmount,
}));
const webhookPayloads = generateWebhookStorm(sampleWebhookCodes);

const summary = {
  generatedAt: new Date().toISOString(),
  counts: {
    condoComTam: condoComTam.length,
    ktxAnVat: ktxAnVat.length,
    counterVoice: counterVoice.length,
    webhookPayloads: webhookPayloads.length,
    totalRecords:
      condoComTam.length +
      ktxAnVat.length +
      counterVoice.length +
      webhookPayloads.length,
  },
};

fs.writeFileSync(
  path.join(outDir, "condo-comtam-corpus.json"),
  JSON.stringify(condoComTam, null, 2)
);
fs.writeFileSync(
  path.join(outDir, "ktx-anvat-corpus.json"),
  JSON.stringify(ktxAnVat, null, 2)
);
fs.writeFileSync(
  path.join(outDir, "counter-voice-corpus.json"),
  JSON.stringify(counterVoice, null, 2)
);
fs.writeFileSync(
  path.join(outDir, "webhook-storm-corpus.json"),
  JSON.stringify(webhookPayloads, null, 2)
);
fs.writeFileSync(
  path.join(outDir, "manifest.json"),
  JSON.stringify(summary, null, 2)
);

console.log("Generated Tin Ting test corpus in ./data/:");
console.log(JSON.stringify(summary, null, 2));

