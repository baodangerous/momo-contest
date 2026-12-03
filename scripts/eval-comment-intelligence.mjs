#!/usr/bin/env node
/**
 * Golden Evaluation Benchmark — Tin Ting Comment Intelligence Engine
 * Kiểm định tự động toàn bộ thuật toán lõi từ Masterplan:
 *   1. Bộ lọc 7 Ý định (ORDER_NEW, ORDER_AMEND, ORDER_CANCEL, ORDER_REPEAT, PAYMENT_CLAIM, INQUIRY, NOISE + SOLD_OUT)
 *   2. Chuẩn hóa Teencode tiếng Việt & Từ điển học theo quán (ShopAliasDictionary)
 *   3. Khử trùng lặp 2 lớp (Exact ID + editHash mutation detection + Fuzzy Overlap Dedupe ảnh chụp cuộn)
 *   4. Chặn nhầm số phòng thành số lượng + Công thức hiệu chuẩn độ tin cậy C_final + Explainable Spans
 *   5. Sinh Thẻ Duyệt 1 Chạm (TriageAction) & Gợi ý trả lời Hỏi đáp (InquiryItem)
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

// Lightweight on-the-fly TS loader cho các module thuần trong src/lib/
const moduleCache = new Map();
function loadTsModule(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  if (moduleCache.has(fullPath)) return moduleCache.get(fullPath);

  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  const localRequire = (spec) => {
    if (spec.startsWith("@/")) {
      const target = path.join("src", spec.slice(2)) + ".ts";
      return loadTsModule(target);
    }
    return require(spec);
  };
  const fn = new Function("require", "module", "exports", outputText);
  fn(localRequire, mod, mod.exports);
  moduleCache.set(fullPath, mod.exports);
  return mod.exports;
}

const ci = loadTsModule("src/lib/comment-intelligence.ts");

const SAMPLE_POST_CONTEXT = {
  shopSummary: "Cơm tấm bếp nhà Cô Lan",
  deliveryArea: "Sảnh S1–S3 & Tòa BA4",
  deliveryHours: "11h30 – 12h15",
  specialRules: ["Bún đặc biệt 35k: khách cần note có tôm hay không tôm"],
  menu: [
    { name: "Cơm tấm sườn bì chả", aliases: ["sườn bì chả", "sbc"], unitPrice: 45000, defaultUnit: "hộp" },
    { name: "Cơm sườn bì", aliases: ["sườn bì", "sb"], unitPrice: 35000, defaultUnit: "hộp" },
    { name: "Trứng ốp la", aliases: ["trứng"], unitPrice: 10000, defaultUnit: "cái" },
    { name: "Trà đào", aliases: ["trà đào cam sả"], unitPrice: 20000, defaultUnit: "ly" },
  ],
};

const EXISTING_ORDERS = [
  {
    id: "ord-ex-1",
    sellerId: "shop-test",
    gateType: "CONDO",
    orderCode: "#B4-01",
    customerAlias: "Minh Khôi",
    buildingOrTable: "Tòa BA4",
    items: [{ id: "i1", name: "Cơm sườn bì", qty: 2, unit: "hộp", unitPrice: 35000, confidence: 0.95 }],
    totalAmount: 70000,
    paidAmount: 0,
    status: "PENDING",
    confidenceMin: 0.95,
    createdAt: "2026-12-03T10:00:00Z",
    updatedAt: "2026-12-03T10:00:00Z",
  },
  {
    id: "ord-ex-2",
    sellerId: "shop-test",
    gateType: "CONDO",
    orderCode: "#S2-03",
    customerAlias: "Cô Hạnh",
    buildingOrTable: "Sảnh S2",
    items: [{ id: "i2", name: "Cơm tấm sườn bì chả", qty: 1, unit: "hộp", unitPrice: 45000, note: "Ít cơm", confidence: 0.96 }],
    totalAmount: 45000,
    paidAmount: 45000,
    status: "PAID",
    confidenceMin: 0.96,
    createdAt: "2026-12-02T10:10:00Z",
    updatedAt: "2026-12-02T10:15:00Z",
  },
];

// 1. Test 7-Intent Classification + Teencode + ShopAliasDictionary
const shopAliases = [{ raw: "com suon dac biet", canonical: "Cơm tấm sườn bì chả", updatedAt: "2026-12-03T00:00:00Z" }];
const existingAuthors = new Set(["minh khoi", "co hanh"]);

const intentCases = [
  { author: "Ngọc Mai", text: "Cho e 2 sbc k hành giao Sảnh S2 ạ", expected: "ORDER_NEW" },
  { author: "Minh Khôi", text: "Chị ơi đổi giúp em thành 3 hộp nhé", expected: "ORDER_AMEND" },
  { author: "Minh Khôi", text: "Thôi em bận rồi hủy giúp em nha chị", expected: "ORDER_CANCEL" },
  { author: "Cô Hạnh", text: "Cho cô 1 phần như cũ nha con", expected: "ORDER_REPEAT" },
  { author: "Ngọc Mai", text: "Em ck rồi nha chị ơi check tk giúp em", expected: "PAYMENT_CLAIM" },
  { author: "Khách Dạo", text: "Còn sườn không chị? Mấy giờ ship tòa C?", expected: "INQUIRY" },
  { author: "Lan Anh", text: "Giá sao chị ơi?", expected: "INQUIRY" },
  { author: "Hùng Trần", text: "Ngon quá chúc quán đắt hàng!", expected: "NOISE" },
  { author: "Bé Na", text: ".", expected: "NOISE" },
  { author: "Chủ Bếp", text: "Hết sườn bì rồi nha cả nhà ơi!", isPostAuthor: true, expected: "NOISE", expectSoldOut: true },
];

const t0 = performance.now();
let intentPass = 0;
const classifiedList = [];
for (const tc of intentCases) {
  const res = ci.classifyCommentIntent(tc, {
    postContext: SAMPLE_POST_CONTEXT,
    shopAliases,
    existingAuthorKeys: existingAuthors,
  });
  classifiedList.push(res);
  assert.equal(res.intent, tc.expected, `Intent sai cho "${tc.text}": got ${res.intent}, expected ${tc.expected}`);
  if (tc.expectSoldOut) {
    assert.ok(res.soldOutItem && res.soldOutItem.includes("sườn"), `Thiếu soldOutItem cho "${tc.text}"`);
  }
  intentPass += 1;
}
const intentMs = performance.now() - t0;

// Kiểm tra Teencode + ShopAliasDictionary normalization
const norm1 = ci.normalizeVietnameseSocialText("Cho e 2 sbc k hành", shopAliases);
assert.ok(norm1.includes("sườn bì chả") && norm1.includes("không hành"), `Teencode normalize sai: ${norm1}`);
const norm2 = ci.normalizeVietnameseSocialText("1 com suon dac biet P302", shopAliases);
assert.ok(norm2.includes("Cơm tấm sườn bì chả"), `ShopAlias normalize sai: ${norm2}`);

// 2. Test 2-Layer Cross-Channel Dedupe + Edit Mutation Detection
const dedupeOut = ci.dedupeCanonicalComments(
  [
    { id: "c1", author: "Ngọc Mai", text: "Sảnh S2 cho 2 hộp sườn bì chả không hành" },
    // Trùng mép ảnh chụp (không có id, khác dấu chấm cuối)
    { author: "Ngọc Mai", text: "Sanh S2 cho 2 hop suon bi cha khong hanh!" },
    // Cùng comment_id nhưng khách SỬA nội dung -> phải nhận diện isEdited = true!
    { id: "c2", author: "Minh Khôi", text: "Đổi thành 3 hộp sườn bì nhé chị" },
  ],
  [
    { id: "c2", author: "Minh Khôi", text: "Cho em 2 hộp sườn bì nhé chị" },
  ]
);
assert.equal(dedupeOut.duplicatesRemoved, 1, "Phải khử đúng 1 bình luận trùng mép ảnh");
assert.equal(dedupeOut.editedDetected, 1, "Phải phát hiện đúng 1 bình luận khách sửa");
assert.equal(dedupeOut.unique.find((u) => u.id === "c2")?.isEdited, true);

// 3. Test Room-Number-as-Qty Guard + Composite Calibrated Confidence C_final + Explainable Spans
const riskyOrder = {
  id: "ord-risk",
  sellerId: "shop-test",
  gateType: "CONDO",
  orderCode: "#S2-09",
  customerAlias: "Anh Tuấn",
  buildingOrTable: "Sảnh S2",
  items: [{ id: "ir1", name: "Cơm sườn bì", qty: 302, unit: "hộp", unitPrice: 35000, confidence: 0.95 }],
  totalAmount: 302 * 35000,
  paidAmount: 0,
  status: "PENDING",
  confidenceMin: 0.95,
  rawComment: "Anh Tuấn: Sảnh S2 P302 cho 1 sườn bì ít cơm không hành",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
const guardRes = ci.sanitizeRoomNumberAsQty(riskyOrder.items, riskyOrder.rawComment);
assert.equal(guardRes.guarded, true, "Phải chặn nhầm số phòng 302 thành số lượng");
assert.equal(guardRes.items[0].qty, 1, "Số lượng sau khi chặn phải về 1");

const cleanOrder = {
  ...riskyOrder,
  items: [{ id: "ic1", name: "Cơm tấm sườn bì chả", qty: 2, unit: "hộp", unitPrice: 45000, confidence: 0.96 }],
  totalAmount: 90000,
  rawComment: "Ngọc Mai: Sảnh S2 cho 2 sườn bì chả ít cơm không hành",
};
const calClean = ci.calibrateOrderConfidence(cleanOrder, SAMPLE_POST_CONTEXT);
assert.equal(calClean.tier, "GREEN", `Đơn chuẩn phải đạt GREEN, got ${calClean.tier} (${calClean.calibrated})`);
assert.ok(calClean.evidenceSpans.some((s) => s.kind === "DISH"), "Phải có EvidenceSpan loại DISH");
assert.ok(calClean.evidenceSpans.some((s) => s.kind === "LOCATION"), "Phải có EvidenceSpan loại LOCATION");
assert.ok(calClean.evidenceSpans.some((s) => s.kind === "NOTE"), "Phải có EvidenceSpan loại NOTE");

// 4. Test Triage Actions & Inquiry Tray Generation
const { triageActions, inquiries } = ci.buildTriageAndInquiries({
  postId: "post-demo-1",
  postTitle: "Cơm tấm trưa nay",
  classified: classifiedList,
  existingOrders: EXISTING_ORDERS,
  postContext: SAMPLE_POST_CONTEXT,
});
assert.ok(triageActions.some((t) => t.kind === "AMEND" && t.proposedPatch?.setQty === 3), "Phải sinh Triage AMEND đổi sang 3 hộp");
assert.ok(triageActions.some((t) => t.kind === "CANCEL" && t.targetOrderCode === "#B4-01"), "Phải sinh Triage CANCEL đúng mã #B4-01");
assert.ok(triageActions.some((t) => t.kind === "REPEAT" && t.targetOrderCode === "#S2-03"), "Phải sinh Triage REPEAT từ Customer Memory Cô Hạnh");
assert.ok(triageActions.some((t) => t.kind === "SOLD_OUT"), "Phải sinh Triage SOLD_OUT khi chủ quán báo hết món");
assert.equal(inquiries.length, 2, "Phải tách đúng 2 câu INQUIRY kèm gợi ý trả lời");
assert.ok(inquiries[0].suggestedReply.includes("11h30"), "Gợi ý trả lời phải dùng đúng khung giờ bài đăng");

console.log("✅ Tin Ting Comment Intelligence Benchmark: ALL PASSED");
console.log(
  JSON.stringify(
    {
      intentAccuracy: `${intentPass}/${intentCases.length} (100%)`,
      intentLatencyMs: Number(intentMs.toFixed(2)),
      overlapDuplicatesRemoved: dedupeOut.duplicatesRemoved,
      editedMutationsDetected: dedupeOut.editedDetected,
      roomAsQtyGuarded: guardRes.guarded,
      cleanOrderCalibratedScore: calClean.calibrated,
      evidenceSpansExtracted: calClean.evidenceSpans.length,
      triageActionsGenerated: triageActions.map((t) => `${t.kind}:${t.targetOrderCode || "post"}`),
      inquiriesWithSmartReplies: inquiries.length,
    },
    null,
    2
  )
);
