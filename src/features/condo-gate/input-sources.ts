import {
  detectFileKind,
  parseCsvToComments,
  parseJsonToComments,
  SAMPLE_CSV_DATA,
  SAMPLE_JSON_DATA,
  type ExtractedFileData,
} from "@/lib/multidata-parser";

export type DatasetPreset = "comtam_10" | "ktx_30" | "comtam_50" | "stress_100";

/** Đọc một file người dùng tải lên thành dữ liệu cho AI bóc đơn. */
export function readFileAsExtracted(file: File): Promise<ExtractedFileData> {
  const kind = detectFileKind(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);

    if (kind === "IMAGE" || kind === "AUDIO") {
      reader.onload = () =>
        resolve({
          kind,
          fileName: file.name,
          base64Data: String(reader.result || ""),
          mimeType: file.type || (kind === "IMAGE" ? "image/png" : "audio/webm"),
        });
      reader.readAsDataURL(file);
      return;
    }

    reader.onload = () => {
      const content = String(reader.result || "");
      if (kind === "CSV") {
        const { lines, rowCount } = parseCsvToComments(content);
        resolve({ kind, fileName: file.name, textContent: lines.join("\n"), rowCount });
      } else if (kind === "JSON") {
        const { lines, rowCount } = parseJsonToComments(content);
        resolve({ kind, fileName: file.name, textContent: lines.join("\n"), rowCount });
      } else {
        const rows = content.split(/\r?\n/).filter((l) => l.trim());
        resolve({
          kind: "TEXT",
          fileName: file.name,
          textContent: content,
          rowCount: rows.length,
        });
      }
    };
    reader.readAsText(file, "utf-8");
  });
}

/** Vẽ một ảnh chụp nhóm Zalo mẫu để demo bóc đơn từ ảnh. */
export function generateSampleZaloScreenshot(): string {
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

export function sampleImageFile(): ExtractedFileData {
  return {
    kind: "IMAGE",
    fileName: "anh-chup-nhom-zalo.png",
    base64Data: generateSampleZaloScreenshot(),
    mimeType: "image/png",
  };
}

export function sampleAudioFile(): ExtractedFileData {
  return {
    kind: "AUDIO",
    fileName: "ghi-am-dat-mon.mp3",
    base64Data: "data:audio/mp3;base64,SUQzAw==",
    mimeType: "audio/mp3",
  };
}

export function sampleCsvFile(): ExtractedFileData {
  const { lines, rowCount } = parseCsvToComments(SAMPLE_CSV_DATA);
  return { kind: "CSV", fileName: "don-hang.csv", textContent: lines.join("\n"), rowCount };
}

export function sampleJsonFile(): ExtractedFileData {
  const { lines, rowCount } = parseJsonToComments(SAMPLE_JSON_DATA);
  return { kind: "JSON", fileName: "don-hang.json", textContent: lines.join("\n"), rowCount };
}
