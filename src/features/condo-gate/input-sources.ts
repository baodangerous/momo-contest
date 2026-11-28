import {
  detectFileKind,
  parseCsvToComments,
  parseJsonToComments,
  SAMPLE_CSV_DATA,
  SAMPLE_JSON_DATA,
  type ExtractedFileData,
} from "@/lib/multidata-parser";

export type DatasetPreset = "comtam_10" | "ktx_30" | "comtam_50" | "stress_100";

/**
 * Vercel giới hạn mỗi request 4.5 MB, và base64 làm file nặng thêm ~33%.
 * Ảnh chụp từ điện thoại được thu nhỏ còn cạnh dài tối đa 2000px (vẫn đủ nét để AI đọc chữ).
 */
const MAX_IMAGE_EDGE = 2000;
const MAX_IMAGE_DATA_URL_CHARS = 1_500_000; // ~1.1 MB: ảnh nhỏ hơn thì giữ nguyên
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

function shrinkImageDataUrl(dataUrl: string): Promise<string | null> {
  if (typeof document === "undefined" || dataUrl.length <= MAX_IMAGE_DATA_URL_CHARS) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/** Đọc một file người dùng tải lên thành dữ liệu cho AI bóc đơn. */
export function readFileAsExtracted(file: File): Promise<ExtractedFileData> {
  const kind = detectFileKind(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);

    if (kind === "IMAGE") {
      reader.onload = async () => {
        const original = String(reader.result || "");
        const shrunk = await shrinkImageDataUrl(original);
        resolve({
          kind,
          fileName: file.name,
          base64Data: shrunk ?? original,
          mimeType: shrunk ? "image/jpeg" : file.type || "image/png",
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    if (kind === "AUDIO") {
      if (file.size > MAX_AUDIO_BYTES) {
        reject(new Error("File ghi âm quá lớn (tối đa 3 MB). Hãy cắt ngắn đoạn ghi âm."));
        return;
      }
      reader.onload = () =>
        resolve({
          kind,
          fileName: file.name,
          base64Data: String(reader.result || ""),
          mimeType: file.type || "audio/webm",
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

/** Đoạn ghi âm đặt món tiếng Việt (giọng đọc tổng hợp, tên và SĐT hư cấu) trong public/samples */
export async function sampleAudioFile(): Promise<ExtractedFileData> {
  const res = await fetch("/samples/ghi-am-dat-mon.m4a");
  const blob = await res.blob();
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return {
    kind: "AUDIO",
    fileName: "ghi-am-dat-mon.m4a",
    base64Data,
    mimeType: "audio/mp4",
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
