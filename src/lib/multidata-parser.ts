/**
 * Universal Multi-Data Extractor for Tin Ting
 * Normalizes uploaded CSV, JSON, and TXT chat logs into clean comment lines
 * ready for Client-Side PII Masking -> AI Order Parsing.
 */

export type MultiDataKind = "IMAGE" | "AUDIO" | "CSV" | "JSON" | "TEXT";

export interface ExtractedFileData {
  kind: MultiDataKind;
  fileName: string;
  textContent?: string;
  base64Data?: string;
  mimeType?: string;
  rowCount?: number;
}

export function detectFileKind(file: File): MultiDataKind {
  const name = file.name.toLowerCase();
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(name)) {
    return "IMAGE";
  }
  if (
    file.type.startsWith("audio/") ||
    /\.(mp3|wav|m4a|ogg|webm|aac)$/.test(name)
  ) {
    return "AUDIO";
  }
  if (name.endsWith(".csv") || file.type === "text/csv") {
    return "CSV";
  }
  if (name.endsWith(".json") || file.type === "application/json") {
    return "JSON";
  }
  return "TEXT";
}

export function parseCsvToComments(csvText: string): {
  lines: string[];
  rowCount: number;
} {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) return { lines: [], rowCount: 0 };

  // Detect header row
  const firstLower = rawLines[0].toLowerCase();
  const hasHeader =
    firstLower.includes("khach") ||
    firstLower.includes("khách") ||
    firstLower.includes("alias") ||
    firstLower.includes("name") ||
    firstLower.includes("comment") ||
    firstLower.includes("mon") ||
    firstLower.includes("món");

  const dataRows = hasHeader ? rawLines.slice(1) : rawLines;
  const lines = dataRows.map((row, idx) => {
    const cols = row
      .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((c) => c.replace(/^"|"$/g, "").trim())
      .filter(Boolean);

    if (cols.length >= 2) {
      return `${cols[0]}: ${cols.slice(1).join(" ")}`;
    }
    return `Khách ${idx + 1}: ${cols[0] ?? row}`;
  });

  return { lines, rowCount: lines.length };
}

export function parseJsonToComments(jsonText: string): {
  lines: string[];
  rowCount: number;
} {
  try {
    const parsed = JSON.parse(jsonText);
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.orders)
        ? parsed.orders
        : Array.isArray(parsed.comments)
          ? parsed.comments
          : [parsed];

    const lines: string[] = [];
    arr.forEach((item: unknown, idx: number) => {
      if (typeof item === "string") {
        lines.push(item);
        return;
      }
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.comment === "string") {
          lines.push(obj.comment);
          return;
        }
        if (typeof obj.transcript === "string") {
          lines.push(`Khách ${idx + 1}: ${obj.transcript}`);
          return;
        }
        const alias = String(
          obj.alias || obj.customerAlias || obj.name || `Khách ${idx + 1}`
        );
        const loc = String(
          obj.building || obj.dropOff || obj.buildingOrTable || "Sảnh S2"
        );
        const orderText = String(obj.order || obj.items || obj.text || "1 sườn bì");
        const phone = obj.phone ? ` sdt ${obj.phone}` : "";
        const room = obj.room ? ` ${obj.room}` : "";
        lines.push(`${alias}: ${loc}${room} ${orderText}${phone}`);
      }
    });

    return { lines, rowCount: lines.length };
  } catch {
    return { lines: [], rowCount: 0 };
  }
}

export const SAMPLE_CSV_DATA = `Khách hàng,Điểm nhận,Đơn đặt món,Ghi chú,Liên hệ
Mèo Ú,Sảnh S2,1 sườn bì chả + 1 trứng ốp la,không hành,tầng 12 phòng 1204 0912345678
Minh Khôi,Rào cổng sau Khu B,2 sườn bì,ít cơm,lầu 4 p.405 0987654321
Hà Linh,Cổng chính Khu A,1 bún đậu đầy đủ + 1 trà đào,giao gấp,0909111222
Tuấn Anh,Block C,1 phần đặc biệt như cũ,không rõ có trứng,p.0802
Ngọc Mai,Lễ tân trệt,2 trà sữa trân châu + 1 bánh tráng trộn,ít đá,0933445566`;

export const SAMPLE_JSON_DATA = JSON.stringify(
  [
    {
      alias: "Bố Gấu",
      building: "Sảnh S2",
      room: "căn 1502",
      order: "1 sườn bì không hành + 1 canh chua",
      phone: "0912345678",
    },
    {
      alias: "Mẹ Bắp",
      building: "Hàng rào Khu A",
      room: "tầng 3 phòng 306",
      order: "2 bún đậu đầy đủ + 1 nem chua rán",
      phone: "0988777666",
    },
    {
      alias: "Anh Đức",
      building: "Tòa BA4",
      room: "p.402",
      order: "1 mì trộn tóp mỡ + 1 trà tắc",
      phone: "0903222111",
    },
  ],
  null,
  2
);

