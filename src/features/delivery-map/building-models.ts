/**
 * Mô hình tòa nhà 3D cho tab Bản đồ giao.
 *
 * MapLibre chỉ dựng được khối đùn thẳng đứng (fill-extrusion), nên mỗi tòa nhà
 * được ghép từ nhiều khối nhỏ xếp chồng: sàn từng tầng xen dải kính, khối đế,
 * lõi thang, mái, phòng kỹ thuật… để nhìn ra hình chung cư / KTX / nhà phố
 * thay vì một hộp màu.
 */

export type BuildingKind = "CONDO" | "TWIN_CONDO" | "DORM" | "GATE" | "SHOPHOUSES" | "KITCHEN";

export type BuildingStatus = "PAID" | "UNPAID" | "AMBIGUOUS";

export interface BuildingPart {
  ring: Array<[number, number]>; // [lng, lat]
  base: number; // mét
  height: number; // mét
  color: string;
}

interface Origin {
  lat: number;
  lng: number;
}

const M_PER_DEG_LAT = 111_320;

/** Đổi tọa độ (mét, trong hệ trục đã xoay của tòa nhà) sang [lng, lat] */
function project(origin: Origin, x: number, y: number, rotDeg: number): [number, number] {
  const r = (rotDeg * Math.PI) / 180;
  const ex = x * Math.cos(r) - y * Math.sin(r);
  const ny = x * Math.sin(r) + y * Math.cos(r);
  const mPerDegLng = M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return [origin.lng + ex / mPerDegLng, origin.lat + ny / M_PER_DEG_LAT];
}

class Builder {
  parts: BuildingPart[] = [];

  constructor(
    private origin: Origin,
    private rot: number
  ) {}

  /** Khối hộp tâm (cx, cy), rộng w (trục x) × sâu d (trục y), từ base đến top */
  box(cx: number, cy: number, w: number, d: number, base: number, top: number, color: string) {
    if (top - base <= 0.05 || w <= 0 || d <= 0) return;
    const hw = w / 2;
    const hd = d / 2;
    const corners: Array<[number, number]> = [
      [cx - hw, cy - hd],
      [cx + hw, cy - hd],
      [cx + hw, cy + hd],
      [cx - hw, cy + hd],
    ];
    const ring = corners.map(([x, y]) => project(this.origin, x, y, this.rot));
    ring.push(ring[0]);
    this.parts.push({ ring, base, height: top, color });
  }

  /**
   * Thân nhà nhiều tầng: mỗi tầng = sàn/lan can sáng màu + dải kính lùi vào trong.
   * Trả về cao độ mái.
   */
  floors(
    cx: number,
    cy: number,
    w: number,
    d: number,
    base: number,
    count: number,
    opts: { floorH?: number; slab: string; glass: string; slabH?: number; inset?: number }
  ): number {
    const floorH = opts.floorH ?? 3.2;
    const slabH = opts.slabH ?? 0.75;
    const inset = opts.inset ?? 0.7;
    for (let i = 0; i < count; i++) {
      const z = base + i * floorH;
      this.box(cx, cy, w, d, z, z + slabH, opts.slab);
      this.box(cx, cy, w - inset * 2, d - inset * 2, z + slabH, z + floorH, opts.glass);
    }
    return base + count * floorH;
  }
}

const STATUS_COLORS: Record<BuildingStatus, { roof: string; roofSelected: string; plaza: string; plazaSelected: string }> = {
  PAID: { roof: "#6EE7B7", roofSelected: "#10B981", plaza: "#EEF7F2", plazaSelected: "#BBF0D6" },
  UNPAID: { roof: "#F9A8D4", roofSelected: "#D81174", plaza: "#FBF1F6", plazaSelected: "#F9CFE3" },
  AMBIGUOUS: { roof: "#FCD34D", roofSelected: "#F59E0B", plaza: "#FBF6E9", plazaSelected: "#FBE3A6" },
};

const CONCRETE = "#E2E8F0";
const ROOF_GREY = "#CBD5E1";
const MECH_GREY = "#94A3B8";

/** Đoán kiểu công trình từ tên điểm giao + mô tả địa chỉ */
export function detectBuildingKind(name: string, addressHint = ""): BuildingKind {
  const t = `${name} ${addressHint}`.toLowerCase();
  if (/(cổng|cong|rào|rao)/.test(t) && !/(bảo vệ|bao ve|trọ|tro)/.test(t)) return "GATE";
  if (/(bảo vệ|bao ve|khu trọ|nhà trọ|tro\b|hẻm|hem)/.test(t)) return "SHOPHOUSES";
  if (/(ktx|ký túc|ky tuc|khu [a-z]\b|ba\d)/.test(t)) return "DORM";
  return "CONDO";
}

/** Hash ổn định để mỗi tòa có chiều cao / hướng / màu hơi khác nhau */
function seedOf(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 100_003;
  return h;
}

export interface BuildingOptions {
  id: string;
  name: string;
  addressHint?: string;
  lat: number;
  lng: number;
  status: BuildingStatus;
  selected: boolean;
  kind?: BuildingKind;
}

/**
 * Dựng mô hình tòa nhà. Tâm mốc (lat, lng) là điểm giao (sảnh/cổng), nơi đặt marker;
 * tòa nhà lùi ra phía sau để marker đứng ở sân trước, không bị khối nhà che.
 */
export function buildBuildingModel(opts: BuildingOptions): BuildingPart[] {
  const seed = seedOf(opts.id + opts.name);
  const rot = -18 + (seed % 5) * 9; // xoay nhẹ cho tự nhiên
  const b = new Builder({ lat: opts.lat, lng: opts.lng }, rot);
  const kind =
    opts.kind ??
    (() => {
      const k = detectBuildingKind(opts.name, opts.addressHint);
      return k === "CONDO" && seed % 3 === 1 ? "TWIN_CONDO" : k;
    })();
  const status = STATUS_COLORS[opts.status];
  const roofAccent = opts.selected ? status.roofSelected : status.roof;
  const plaza = opts.selected ? status.plazaSelected : status.plaza;

  switch (kind) {
    case "CONDO":
    case "TWIN_CONDO": {
      // Sân trước + khối đế thương mại 2 tầng
      b.box(0, 4, 60, 52, 0, 0.3, plaza);
      const podiumTop = b.floors(0, 16, 50, 30, 0.3, 2, {
        floorH: 4.2,
        slab: "#EDE6DB",
        glass: "#B9A48E",
        slabH: 0.9,
      });
      b.box(0, 16, 50, 30, podiumTop, podiumTop + 0.6, ROOF_GREY);

      const floorCount = 14 + (seed % 4) * 3;
      const towers: Array<[number, number, number]> =
        kind === "TWIN_CONDO"
          ? [
              [-12, 17, 18],
              [12, 17, 18],
            ]
          : [[0, 17, 34]];
      towers.forEach(([tx, ty, tw], i) => {
        const td = 20;
        const n = floorCount - i * 3;
        const top = b.floors(tx, ty, tw, td, podiumTop + 0.6, n, {
          slab: "#F8F5EF",
          glass: i % 2 ? "#7FA6C6" : "#8DB2D0",
        });
        // Lõi thang chạy dọc mặt tiền
        b.box(tx, ty - td / 2 + 0.6, 4, 2.2, podiumTop + 0.6, top + 3.2, "#EFE9DF");
        // Ban công hai bên mặt tiền
        b.box(tx - tw / 2 + 2.2, ty - td / 2 - 0.4, 3.6, 1.6, podiumTop + 0.6, top - 0.4, "#F1ECE4");
        b.box(tx + tw / 2 - 2.2, ty - td / 2 - 0.4, 3.6, 1.6, podiumTop + 0.6, top - 0.4, "#F1ECE4");
        // Mái: viền mái màu trạng thái + phòng kỹ thuật + bồn nước
        b.box(tx, ty, tw + 0.6, td + 0.6, top, top + 1.1, roofAccent);
        b.box(tx + tw * 0.15, ty + 2, tw * 0.35, td * 0.35, top + 1.1, top + 4.2, MECH_GREY);
        b.box(tx - tw * 0.22, ty + 3, 2.6, 2.6, top + 1.1, top + 5.6, CONCRETE);
      });
      // Mái sảnh đón khách
      b.box(0, -0.5, 14, 6, 3.6, 4.2, "#A50064");
      b.box(-6, -2.8, 0.6, 0.6, 0.3, 3.6, CONCRETE);
      b.box(6, -2.8, 0.6, 0.6, 0.3, 3.6, CONCRETE);
      break;
    }

    case "DORM": {
      b.box(0, 6, 74, 34, 0, 0.3, plaza);
      const top = b.floors(0, 13, 64, 13, 0.3, 6, {
        floorH: 3.4,
        slab: "#F3E7D6",
        glass: "#A8C2D5",
        slabH: 0.95,
        inset: 1.1,
      });
      // Hành lang chạy dọc mặt trước (lan can nhô ra)
      for (let i = 1; i < 6; i++) {
        const z = 0.3 + i * 3.4;
        b.box(0, 13 - 6.5 - 0.9, 64, 1.8, z, z + 1.0, "#EADCC8");
      }
      // Hai khối cầu thang hai đầu
      b.box(-33, 13, 5, 9, 0.3, top + 2.6, "#E7D5BD");
      b.box(33, 13, 5, 9, 0.3, top + 2.6, "#E7D5BD");
      // Mái + bồn nước
      b.box(0, 13, 64.6, 13.6, top, top + 1.0, roofAccent);
      b.box(-18, 15, 3, 3, top + 1, top + 4.6, CONCRETE);
      b.box(18, 15, 3, 3, top + 1, top + 4.6, CONCRETE);
      break;
    }

    case "GATE": {
      b.box(0, 8, 70, 40, 0, 0.3, plaza);
      // Trụ cổng + xà ngang mang màu thương hiệu
      b.box(-9, 0, 1.8, 1.8, 0.3, 6.4, "#F1F5F9");
      b.box(9, 0, 1.8, 1.8, 0.3, 6.4, "#F1F5F9");
      b.box(0, 0, 20.5, 2.2, 5.0, 6.6, "#A50064");
      // Hàng rào hai bên
      b.box(-24, 0, 28, 0.5, 0.3, 2.1, "#94A3B8");
      b.box(24, 0, 28, 0.5, 0.3, 2.1, "#94A3B8");
      // Chốt bảo vệ
      b.box(14, 4, 4, 3.4, 0.3, 3.0, "#E0F2FE");
      b.box(14, 4, 5, 4.4, 3.0, 3.5, roofAccent);
      // Dãy KTX phía sau cổng
      const top = b.floors(0, 24, 56, 12, 0.3, 5, {
        floorH: 3.4,
        slab: "#F3E7D6",
        glass: "#A8C2D5",
        slabH: 0.95,
        inset: 1.1,
      });
      b.box(0, 24, 56.6, 12.6, top, top + 1.0, roofAccent);
      b.box(-29, 24, 4.5, 8, 0.3, top + 2.4, "#E7D5BD");
      break;
    }

    case "SHOPHOUSES": {
      b.box(0, 6, 46, 30, 0, 0.3, plaza);
      const facades = ["#F4D9C6", "#E9EEF3", "#F6E7B4", "#DCE8D5", "#F3D1DC", "#E5DEF5"];
      for (let i = 0; i < 6; i++) {
        const x = -15 + i * 6;
        const n = 2 + ((seed + i * 7) % 3); // 2–4 tầng
        const top = b.floors(x, 12, 5.4, 15, 0.3, n, {
          floorH: 3.4,
          slab: facades[(seed + i) % facades.length],
          glass: "#9DB7CC",
          slabH: 1.1,
          inset: 0.35,
        });
        b.box(x, 12, 5.6, 15.2, top, top + 0.8, i % 2 ? roofAccent : "#C2410C");
        // Mái hiên tầng trệt
        b.box(x, 12 - 7.5 - 0.9, 5.2, 1.8, 2.9, 3.2, "#64748B");
      }
      break;
    }

    case "KITCHEN": {
      b.box(0, 3, 24, 22, 0, 0.3, "#FCE7F3");
      const top = b.floors(0, 8, 8, 16, 0.3, 3, {
        floorH: 3.5,
        slab: "#FFF1F7",
        glass: "#E9A8C8",
        slabH: 1.0,
        inset: 0.4,
      });
      b.box(0, 8, 8.4, 16.4, top, top + 1.0, "#7A0047");
      // Mái hiên hồng MoMo + biển hiệu
      b.box(0, -0.9, 8.6, 2.6, 3.0, 3.4, "#A50064");
      b.box(0, -0.1, 7.2, 0.4, 3.8, 5.2, "#4D042D");
      // Nhà kế bên cho cảm giác dãy phố
      const t2 = b.floors(8.2, 9, 7.6, 15, 0.3, 4, {
        floorH: 3.4,
        slab: "#EEF2F6",
        glass: "#A3BBCD",
        slabH: 1.0,
        inset: 0.4,
      });
      b.box(8.2, 9, 8, 15.4, t2, t2 + 0.8, ROOF_GREY);
      const t3 = b.floors(-8.2, 9, 7.6, 15, 0.3, 2, {
        floorH: 3.4,
        slab: "#F6E7B4",
        glass: "#A3BBCD",
        slabH: 1.0,
        inset: 0.4,
      });
      b.box(-8.2, 9, 8, 15.4, t3, t3 + 0.8, "#C2410C");
      break;
    }
  }

  return b.parts;
}

/** Đổi danh sách khối thành GeoJSON cho nguồn fill-extrusion */
export function partsToFeatures(parts: BuildingPart[], hubId: string) {
  return parts.map((p) => ({
    type: "Feature" as const,
    properties: { hubId, base: p.base, height: p.height, color: p.color },
    geometry: { type: "Polygon" as const, coordinates: [p.ring] },
  }));
}
