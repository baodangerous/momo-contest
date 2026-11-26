"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  FileJson,
  FileSpreadsheet,
  FileText,
  Mic,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  detectFileKind,
  parseCsvToComments,
  parseJsonToComments,
  SAMPLE_CSV_DATA,
  SAMPLE_JSON_DATA,
  type ExtractedFileData,
} from "@/lib/multidata-parser";

interface MultiDataDropzoneProps {
  activeFile: ExtractedFileData | null;
  isParsing: boolean;
  onDataExtracted: (data: ExtractedFileData) => void;
  onClear: () => void;
}

function generateSampleZaloScreenshot(): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#E5EEF7";
  ctx.fillRect(0, 0, 640, 360);
  ctx.fillStyle = "#0068FF";
  ctx.fillRect(0, 0, 640, 50);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.fillText("Chợ Cư Dân & KTX — Cơm Trưa (428 thành viên)", 20, 31);

  const msgs = [
    ["Mèo Ú", "Sảnh S2 tầng 12 p.1204 cho 1 sườn bì chả + 1 trứng ốp la, không hành", 70],
    ["Minh Khôi", "Rào cổng sau Khu B lấy 2 sườn bì ít cơm nha shop, gọi 0987654321", 140],
    ["Hà Linh", "Cổng chính Khu A 1 bún đậu đầy đủ + 1 trà đào", 210],
    ["Tuấn Anh", "Block C cho 1 phần đặc biệt như cũ nha chị (không rõ trứng)", 280],
  ] as const;

  for (const [name, text, y] of msgs) {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(18, y, 604, 56, 12);
    ctx.fill();
    ctx.fillStyle = "#A50064";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText(name, 32, y + 21);
    ctx.fillStyle = "#111827";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(text, 32, y + 43);
  }
  return canvas.toDataURL("image/png");
}

export function MultiDataDropzone({
  activeFile,
  isParsing,
  onDataExtracted,
  onClear,
}: MultiDataDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    const kind = detectFileKind(file);
    const reader = new FileReader();

    if (kind === "IMAGE" || kind === "AUDIO") {
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        onDataExtracted({
          kind,
          fileName: file.name,
          base64Data: dataUrl,
          mimeType: file.type || (kind === "IMAGE" ? "image/png" : "audio/webm"),
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    reader.onload = () => {
      const content = String(reader.result || "");
      if (kind === "CSV") {
        const { lines, rowCount } = parseCsvToComments(content);
        onDataExtracted({
          kind: "CSV",
          fileName: file.name,
          textContent: lines.join("\n"),
          rowCount,
        });
      } else if (kind === "JSON") {
        const { lines, rowCount } = parseJsonToComments(content);
        onDataExtracted({
          kind: "JSON",
          fileName: file.name,
          textContent: lines.join("\n"),
          rowCount,
        });
      } else {
        const rows = content.split(/\r?\n/).filter((l) => l.trim());
        onDataExtracted({
          kind: "TEXT",
          fileName: file.name,
          textContent: content,
          rowCount: rows.length,
        });
      }
    };
    reader.readAsText(file, "utf-8");
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*,audio/*,.csv,.json,.txt,.md,.log"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processFile(f);
          e.target.value = "";
        }}
        className="hidden"
      />

      {activeFile ? (
        <div className="relative overflow-hidden rounded-xl border-2 border-[#3B82F6]/40 bg-slate-50 p-3">
          {activeFile.kind === "IMAGE" && activeFile.base64Data ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeFile.base64Data}
              alt={activeFile.fileName}
              className="max-h-36 w-full object-contain rounded-lg"
            />
          ) : (
            <div className="flex items-center gap-3 py-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#3B82F6]">
                {activeFile.kind === "AUDIO" ? (
                  <Mic className="h-5 w-5" />
                ) : activeFile.kind === "CSV" ? (
                  <FileSpreadsheet className="h-5 w-5" />
                ) : activeFile.kind === "JSON" ? (
                  <FileJson className="h-5 w-5" />
                ) : (
                  <FileText className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-[#1A0512] truncate">
                  [{activeFile.kind}] {activeFile.fileName}
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  {activeFile.rowCount
                    ? `Đã đọc ${activeFile.rowCount} dòng dữ liệu • Tự ẩn danh PII & bóc đơn`
                    : "AI Multimodal đang xử lý trực tiếp dữ liệu đa phương tiện"}
                </div>
              </div>
            </div>
          )}

          {isParsing && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#1A0512]/55 backdrop-blur-[2px] text-white text-xs font-bold gap-2">
              <Sparkles className="h-4 w-4 text-[#5CA9FB] animate-twinkle" />
              <span>Multi-Data AI đang phân tích {activeFile.kind}...</span>
            </div>
          )}

          <div className="absolute right-2 top-2 flex gap-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-bold text-[#1A0512] shadow-xs cursor-pointer"
            >
              Đổi file
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg bg-slate-900/80 p-1 text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) processFile(f);
          }}
          onClick={() => fileRef.current?.click()}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition cursor-pointer ${
            dragging
              ? "border-[#A50064] bg-pink-50/60"
              : "border-slate-300 bg-[#F8FAFC] hover:border-[#3B82F6] hover:bg-blue-50/40"
          }`}
        >
          <UploadCloud className="h-7 w-7 text-[#3B82F6] mb-1.5" />
          <p className="text-xs font-bold text-[#1A0512]">
            Thả mọi loại dữ liệu: Ảnh • Âm thanh • CSV • JSON • TXT (hoặc Ctrl+V)
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Tự động ẩn danh PII &amp; bóc đơn ngay sau khi tải lên
          </p>

          <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
            <Button
              type="button"
              variant="ai"
              size="sm"
              icon={<Camera className="h-3.5 w-3.5" />}
              onClick={(e) => {
                e.stopPropagation();
                onDataExtracted({
                  kind: "IMAGE",
                  fileName: "zalo-nhom-com-trua.png",
                  base64Data: generateSampleZaloScreenshot(),
                  mimeType: "image/png",
                });
              }}
            >
              Ảnh Zalo mẫu
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Mic className="h-3.5 w-3.5 text-[#A50064]" />}
              onClick={(e) => {
                e.stopPropagation();
                onDataExtracted({
                  kind: "AUDIO",
                  fileName: "ghi-am-dat-mon-ktx.mp3",
                  base64Data: "data:audio/mp3;base64,SUQzAw==",
                  mimeType: "audio/mp3",
                });
              }}
            >
              Audio mẫu
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<FileSpreadsheet className="h-3.5 w-3.5 text-[#10B981]" />}
              onClick={(e) => {
                e.stopPropagation();
                const { lines, rowCount } = parseCsvToComments(SAMPLE_CSV_DATA);
                onDataExtracted({
                  kind: "CSV",
                  fileName: "don-hang-trua.csv",
                  textContent: lines.join("\n"),
                  rowCount,
                });
              }}
            >
              CSV mẫu
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<FileJson className="h-3.5 w-3.5 text-amber-600" />}
              onClick={(e) => {
                e.stopPropagation();
                const { lines, rowCount } = parseJsonToComments(SAMPLE_JSON_DATA);
                onDataExtracted({
                  kind: "JSON",
                  fileName: "export-don-ktx.json",
                  textContent: lines.join("\n"),
                  rowCount,
                });
              }}
            >
              JSON mẫu
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

