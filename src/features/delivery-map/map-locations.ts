import type { Order } from "@/types/khop";

export interface GeoPoint {
  lat: number;
  lng: number;
  addressHint: string;
}

/** Tọa độ Bếp trung tâm (khu Làng Đại Học / Chung cư Thủ Đức — có đường thật trên OSM/OSRM) */
export const KITCHEN_LOCATION: GeoPoint & { name: string } = {
  name: "Bếp Cô Lan",
  lat: 10.8768,
  lng: 106.8018,
  addressHint: "Bếp trung tâm · Khu đô thị ĐHQG Thủ Đức",
};

/** Bảng tọa độ thực tế cho các điểm giao phổ biến quanh chung cư / KTX */
const KNOWN_HUBS: Array<{ keywords: string[]; point: GeoPoint }> = [
  {
    keywords: ["sảnh s1", "s1", "tòa s1", "block a"],
    point: { lat: 10.8752, lng: 106.8034, addressHint: "Sảnh trệt Tòa S1 · Chung cư Ánh Dương" },
  },
  {
    keywords: ["sảnh s2", "s2", "tòa s2", "block b", "tháp b"],
    point: { lat: 10.8781, lng: 106.8055, addressHint: "Sảnh trệt Tòa S2 · Chung cư Ánh Dương" },
  },
  {
    keywords: ["sảnh s3", "s3", "tòa s3", "block c"],
    point: { lat: 10.8794, lng: 106.8072, addressHint: "Sảnh trệt Tòa S3 · Chung cư Ánh Dương" },
  },
  {
    keywords: ["khu b", "cổng sau", "rào cổng sau", "cổng chính khu b"],
    point: { lat: 10.8798, lng: 106.8092, addressHint: "Cổng sau KTX Khu B · ĐHQG TP.HCM" },
  },
  {
    keywords: ["khu a", "hàng rào khu a"],
    point: { lat: 10.8786, lng: 106.8065, addressHint: "Hàng rào KTX Khu A · ĐHQG TP.HCM" },
  },
  {
    keywords: ["ba4", "tòa ba4", "ktx"],
    point: { lat: 10.8742, lng: 106.8091, addressHint: "Tòa BA4 · KTX Khu A mở rộng" },
  },
  {
    keywords: ["bảo vệ", "khu trọ", "hẻm", "linh xuân"],
    point: { lat: 10.8731, lng: 106.8002, addressHint: "Cổng bảo vệ Khu trọ Linh Xuân" },
  },
  {
    keywords: ["lễ tân", "sảnh chính"],
    point: { lat: 10.8764, lng: 106.8049, addressHint: "Quầy lễ tân trệt · Sảnh chính" },
  },
];

/** Chuẩn hóa tên điểm giao về tọa độ cố định (nếu là điểm mới thì hash tọa độ gần khu vực) */
export function resolveHubLocation(buildingOrTable: string): GeoPoint {
  const norm = buildingOrTable.toLowerCase().trim();
  for (const entry of KNOWN_HUBS) {
    if (entry.keywords.some((k) => norm.includes(k))) {
      return entry.point;
    }
  }
  // Tạo tọa độ ổn định quanh khu vực chung cư/KTX cho tên điểm giao lạ
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash * 31 + norm.charCodeAt(i)) % 10000;
  }
  const latOffset = ((hash % 100) / 100 - 0.5) * 0.008;
  const lngOffset = (((Math.floor(hash / 100) % 100) / 100) - 0.5) * 0.009;
  return {
    lat: KITCHEN_LOCATION.lat + latOffset,
    lng: KITCHEN_LOCATION.lng + lngOffset,
    addressHint: buildingOrTable,
  };
}

/** Tính khoảng cách đường chim bay (km) giữa 2 tọa độ */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Chọn ảnh món ăn thật phù hợp nhất cho đơn hàng / bài viết */
export function getFoodImageForText(text: string): string {
  const norm = text.toLowerCase();
  if (norm.includes("bún đậu") || norm.includes("nem chua") || norm.includes("mắm tôm")) {
    return "/images/food-bundau.jpg";
  }
  if (norm.includes("cơm gà") || norm.includes("gà xối mỡ")) {
    return "/images/food-comga.jpg";
  }
  if (
    norm.includes("trà đào") ||
    norm.includes("trà sữa") ||
    norm.includes("trà tắc") ||
    norm.includes("cà phê") ||
    norm.includes("nước")
  ) {
    return "/images/food-tradao.jpg";
  }
  return "/images/food-comtam.jpg";
}

export function getFoodImageForOrder(order: Order): string {
  const combined = `${order.items.map((i) => i.name).join(" ")} ${order.batchLabel ?? ""}`;
  return getFoodImageForText(combined);
}
