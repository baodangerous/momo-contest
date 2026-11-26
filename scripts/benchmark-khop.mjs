#!/usr/bin/env node
/**
 * MoMo Khớp AI — Live Automated Stress-Test & Accuracy Benchmark
 * Runs against http://localhost:3000 to verify:
 *  1. Client-side PII Masking recall on 300+ Vietnamese comments
 *  2. /api/parse-order throughput & latency (Condo + Counter gates)
 *  3. /api/webhook/payment security (401 rejection on invalid x-api-key)
 *  4. /api/webhook/payment reconciliation accuracy (EXACT / SHORTFALL / OVERPAYMENT / UNMATCHED)
 */

import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.KHOP_BASE_URL || "http://localhost:3000";
const WEBHOOK_KEY =
  process.env.WEBHOOK_SECRET_KEY || "momo-tinting-webhook-secret-2026";

const VN_PHONE_REGEX = /(?<!\d)(0[35789])([\s.-]?\d){8}(?!\d)/g;
const SENSITIVE_ROOM_REGEX =
  /\b(?:(?:tầng|tang|lầu|lau)\s*\d{1,2}\s*[-,]?\s*(?:phòng|phong|căn|can|p\.?)\s*\d{2,4}[A-Za-z]?|(?:phòng|phong|căn\s*hộ|can\s*ho|căn|can|p\.)\s*\d{2,4}(?:\.\d{1,2})?[A-Za-z]?|\bP\d{3,4}[A-Za-z]?|[A-Z]{1,2}\d?(?:\.\d{2})?[.-]\d{3,4}[A-Za-z]?|(?:hẻm|hem|số\s*nhà|so\s*nha)\s*\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)*)\b/gi;

function maskPII(raw) {
  let phones = 0;
  let rooms = 0;
  const masked = raw
    .replace(VN_PHONE_REGEX, () => `[PHONE_MASKED_${++phones}]`)
    .replace(SENSITIVE_ROOM_REGEX, () => `[ROOM_MASKED_${++rooms}]`);
  return { masked, phones, rooms };
}

async function main() {
  const dataDir = path.resolve(process.cwd(), "data");
  const condoCorpus = JSON.parse(
    fs.readFileSync(path.join(dataDir, "condo-comtam-corpus.json"), "utf8")
  );
  const counterCorpus = JSON.parse(
    fs.readFileSync(path.join(dataDir, "counter-voice-corpus.json"), "utf8")
  );

  console.log(`\n=== Tin Ting Live Benchmark (${BASE_URL}) ===`);

  // 1. PII Masking Recall Benchmark
  let expectedPhones = 0;
  let caughtPhones = 0;
  let expectedRooms = 0;
  let caughtRooms = 0;

  for (const row of condoCorpus) {
    const res = maskPII(row.comment);
    if (row.hasPhone) {
      expectedPhones++;
      if (res.phones > 0) caughtPhones++;
    }
    if (row.hasRoom) {
      expectedRooms++;
      if (res.rooms > 0) caughtRooms++;
    }
  }

  console.log(
    `[1/4] PII Masking Recall (${condoCorpus.length} comments):` +
      `\n      • Phone numbers masked: ${caughtPhones}/${expectedPhones} (${((caughtPhones / expectedPhones) * 100).toFixed(1)}%)` +
      `\n      • Room numbers masked : ${caughtRooms}/${expectedRooms} (${((caughtRooms / expectedRooms) * 100).toFixed(1)}%)`
  );

  // 2. Condo Gate Batch Parse Benchmark (5 batches x 20 comments = 100 orders)
  const t0 = performance.now();
  const parsedCondoOrders = [];
  for (let b = 0; b < 5; b++) {
    const slice = condoCorpus.slice(b * 20, (b + 1) * 20);
    const rawBatch = slice.map((s) => s.comment).join("\n");
    const { masked } = maskPII(rawBatch);
    const res = await fetch(`${BASE_URL}/api/parse-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gateType: "CONDO", maskedText: masked }),
    });
    const json = await res.json();
    if (json.ok && Array.isArray(json.orders)) {
      parsedCondoOrders.push(...json.orders);
    }
  }
  const parseMs = performance.now() - t0;
  const lowConfCount = parsedCondoOrders.filter((o) => o.confidenceMin < 0.8).length;
  console.log(
    `[2/4] Condo Parse Stress-Test: ${parsedCondoOrders.length} orders parsed in ${parseMs.toFixed(0)}ms` +
      ` (${(parsedCondoOrders.length / (parseMs / 1000)).toFixed(1)} orders/sec, ${lowConfCount} flagged low-confidence)`
  );

  // 3. Counter Voice Gate Parse Benchmark (25 voice orders)
  const tCounter = performance.now();
  let counterOk = 0;
  for (const row of counterCorpus.slice(0, 25)) {
    const res = await fetch(`${BASE_URL}/api/parse-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gateType: "COUNTER", maskedText: row.transcript }),
    });
    const json = await res.json();
    if (json.ok && json.orders?.[0]?.totalAmount > 0) counterOk++;
  }
  console.log(
    `[3/4] Counter Voice Parse: ${counterOk}/25 voice orders parsed in ${(performance.now() - tCounter).toFixed(0)}ms`
  );

  // 4. Webhook Security & Reconciliation Storm
  const unauthRes = await fetch(`${BASE_URL}/api/webhook/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": "WRONG-KEY" },
    body: JSON.stringify({ transferAmount: 50000, content: "FAKE S209" }),
  });

  const stats = { EXACT: 0, SHORTFALL: 0, OVERPAYMENT: 0, UNMATCHED: 0 };
  const tWh = performance.now();
  const sampleTargets = parsedCondoOrders.slice(0, 20);

  for (let i = 0; i < sampleTargets.length; i++) {
    const ord = sampleTargets[i];
    const mod = i % 4;
    const amount =
      mod === 0
        ? ord.totalAmount
        : mod === 1
          ? Math.max(5000, ord.totalAmount - 15000)
          : mod === 2
            ? ord.totalAmount + 10000
            : 50000;
    const content =
      mod === 3
        ? "NGUYEN VAN TEST CHUYEN KHOAN"
        : `NGUYEN THI TEST CK ${ord.orderCode.replace("#", "")}`;

    const res = await fetch(`${BASE_URL}/api/webhook/payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": WEBHOOK_KEY,
      },
      body: JSON.stringify({
        provider: i % 2 === 0 ? "SEPAY" : "CASSO",
        transferAmount: amount,
        content,
        senderName: "BENCHMARK USER",
      }),
    });
    const json = await res.json();
    const st = json.reconciliation?.matchStatus || json.matchStatus || "UNMATCHED";
    if (stats[st] !== undefined) stats[st]++;
  }

  console.log(
    `[4/4] Webhook Security & Reconciliation Storm (20 txs in ${(performance.now() - tWh).toFixed(0)}ms):` +
      `\n      • Unauthorized webhook rejected: HTTP ${unauthRes.status} (${unauthRes.status === 401 ? "PASS" : "FAIL"})` +
      `\n      • Match breakdown: EXACT=${stats.EXACT}, SHORTFALL=${stats.SHORTFALL}, OVERPAYMENT=${stats.OVERPAYMENT}, UNMATCHED=${stats.UNMATCHED}`
  );
  console.log("=== Benchmark Complete ===\n");
}

main().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});

