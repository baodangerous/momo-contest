import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { SAMPLE_CONDO_COMMENTS } from "@/lib/demo-data";

interface CorpusRow {
  comment: string;
  building: string;
}

function readCorpus(filename: string): CorpusRow[] {
  const filePath = path.resolve(process.cwd(), "data", filename);
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export async function GET(request: NextRequest) {
  const preset = request.nextUrl.searchParams.get("preset") || "comtam_10";

  if (preset === "comtam_10") {
    return NextResponse.json({
      ok: true,
      preset,
      label: "10 comment Cơm tấm (Mặc định)",
      count: 10,
      text: SAMPLE_CONDO_COMMENTS,
    });
  }

  if (preset === "ktx_30") {
    const rows = readCorpus("ktx-anvat-corpus.json").slice(0, 30);
    return NextResponse.json({
      ok: true,
      preset,
      label: "30 đơn KTX ĐHQG (Bún đậu & Trà sữa)",
      count: rows.length,
      text: rows.map((r) => r.comment).join("\n"),
    });
  }

  if (preset === "comtam_50") {
    const rows = readCorpus("condo-comtam-corpus.json").slice(0, 50);
    return NextResponse.json({
      ok: true,
      preset,
      label: "50 đơn Cao điểm Trưa (S1–S5)",
      count: rows.length,
      text: rows.map((r) => r.comment).join("\n"),
    });
  }

  if (preset === "stress_100") {
    const rows = readCorpus("condo-comtam-corpus.json").slice(0, 100);
    return NextResponse.json({
      ok: true,
      preset,
      label: "100 đơn Stress-Test Chung cư S1–S5",
      count: rows.length,
      text: rows.map((r) => r.comment).join("\n"),
    });
  }

  return NextResponse.json({ error: "Unknown preset" }, { status: 400 });
}

