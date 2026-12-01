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

/** Vị trí quán (Bếp) đang dùng trên bản đồ */
export interface KitchenPoint {
  lat: number;
  lng: number;
  name: string;
  addressHint: string;
}

/** Quán ở xa khu mẫu ĐHQG hơn ngưỡng này thì điểm giao được đặt quanh quán thay vì theo bảng tọa độ mẫu */
const DEMO_AREA_RADIUS_KM = 2.5;

export function isInDemoArea(point: { lat: number; lng: number }): boolean {
  return haversineKm(point, KITCHEN_LOCATION) <= DEMO_AREA_RADIUS_KM;
}

function hashText(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 1_000_003;
  }
  return hash;
}

/**
 * Chuẩn hóa tên điểm giao về tọa độ.
 * - Quán trong khu mẫu (hoặc bản Demo): dùng bảng tọa độ mẫu; tên lạ thì đặt ổn định gần khu vực.
 * - Quán ở nơi khác: chưa có địa chỉ thật của điểm giao, nên đặt ổn định quanh quán
 *   (bán kính ~150–650 m, theo hash của tên) và đánh dấu là vị trí ước lượng.
 */
export function resolveHubLocation(
  buildingOrTable: string,
  kitchen: { lat: number; lng: number } = KITCHEN_LOCATION
): GeoPoint & { approximate: boolean } {
  const norm = buildingOrTable.toLowerCase().trim();

  if (isInDemoArea(kitchen)) {
    for (const entry of KNOWN_HUBS) {
      if (entry.keywords.some((k) => norm.includes(k))) {
        return { ...entry.point, approximate: false };
      }
    }
    const hash = hashText(norm) % 10000;
    const latOffset = ((hash % 100) / 100 - 0.5) * 0.008;
    const lngOffset = ((Math.floor(hash / 100) % 100) / 100 - 0.5) * 0.009;
    return {
      lat: KITCHEN_LOCATION.lat + latOffset,
      lng: KITCHEN_LOCATION.lng + lngOffset,
      addressHint: buildingOrTable,
      approximate: true,
    };
  }

  const hash = hashText(norm);
  const angle = ((hash % 360) * Math.PI) / 180;
  const distM = 150 + (Math.floor(hash / 360) % 500);
  const dLat = (distM * Math.cos(angle)) / 111_320;
  const dLng = (distM * Math.sin(angle)) / (111_320 * Math.cos((kitchen.lat * Math.PI) / 180));
  return {
    lat: kitchen.lat + dLat,
    lng: kitchen.lng + dLng,
    addressHint: `${buildingOrTable} · vị trí ước lượng quanh quán`,
    approximate: true,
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
