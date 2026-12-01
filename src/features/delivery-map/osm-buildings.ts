import type * as maplibregl from "maplibre-gl";

/**
 * Vẽ lại các tòa nhà OSM có sẵn trên nền bản đồ (lớp "building-3d" của style Liberty)
 * thành tòa nhà có từng tầng: sàn sáng màu xen dải kính, trên cùng là viền mái.
 *
 * fill-extrusion chỉ đùn mỗi polygon thành MỘT khối trên mỗi lớp, nên mỗi tầng là
 * hai lớp (sàn + kính) dùng chung nguồn dữ liệu; tầng nào vượt chiều cao thật của
 * tòa thì bị bộ lọc ẩn đi. Tòa cao hơn MAX_FLOORS tầng gộp phần trên vào dải kính cuối.
 */

const FLOOR_H = 3.4; // mét / tầng
const SLAB_H = 0.9; // sàn + lan can
const ROOF_H = 0.8; // viền mái
const MAX_FLOORS = 10;

type Expr = maplibregl.ExpressionSpecification;

const HEIGHT: Expr = ["to-number", ["coalesce", ["get", "render_height"], 6]];
const MIN_HEIGHT: Expr = ["to-number", ["coalesce", ["get", "render_min_height"], 0]];
/** Đỉnh phần thân (chừa chỗ cho viền mái) */
const BODY_TOP: Expr = ["max", ["-", HEIGHT, ROOF_H], ["+", MIN_HEIGHT, 0.2]];

/** Màu mặt tiền thay đổi theo từng tòa (dựa vào chiều cao để ổn định giữa các lần vẽ) */
const FACADE: Expr = [
  "match",
  ["%", ["floor", ["*", HEIGHT, 7]], 5],
  0, "#F4EFE7",
  1, "#EDF1F6",
  2, "#F6EADF",
  3, "#EAF0E8",
  "#F3ECEF",
];
const GLASS: Expr = [
  "match",
  ["%", ["floor", ["*", HEIGHT, 7]], 3],
  0, "#9DB8CF",
  1, "#A9BFD0",
  "#93AFC7",
];
const ROOF = "#D3CEC6";

export const OSM_BUILDING_LAYER_PREFIX = "tt-osm-bld-";

export function styleOsmBuildingsAsFloors(map: maplibregl.Map): void {
  const original = map.getStyle().layers?.find((l) => l.id === "building-3d") as
    | maplibregl.FillExtrusionLayerSpecification
    | undefined;
  if (!original || map.getLayer(`${OSM_BUILDING_LAYER_PREFIX}roof`)) return;

  const baseFilter = (original.filter ?? ["literal", true]) as Expr;
  const common = {
    type: "fill-extrusion" as const,
    source: original.source,
    "source-layer": original["source-layer"],
    minzoom: original.minzoom ?? 14,
  };

  const addBand = (id: string, z0: number, z1: number | null, color: Expr) => {
    const bandBase: Expr = ["max", z0, MIN_HEIGHT];
    const bandTop: Expr = z1 === null ? BODY_TOP : ["min", z1, BODY_TOP];
    map.addLayer(
      {
        ...common,
        id,
        filter: ["all", baseFilter, [">", bandTop, bandBase]],
        paint: {
          "fill-extrusion-base": bandBase,
          "fill-extrusion-height": bandTop,
          "fill-extrusion-color": color,
          "fill-extrusion-opacity": 1,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      "building-3d"
    );
  };

  for (let k = 0; k < MAX_FLOORS; k++) {
    const z0 = k * FLOOR_H;
    const isLast = k === MAX_FLOORS - 1;
    addBand(`${OSM_BUILDING_LAYER_PREFIX}slab-${k}`, z0, z0 + SLAB_H, FACADE);
    addBand(`${OSM_BUILDING_LAYER_PREFIX}glass-${k}`, z0 + SLAB_H, isLast ? null : (k + 1) * FLOOR_H, GLASS);
  }

  // Viền mái
  map.addLayer(
    {
      ...common,
      id: `${OSM_BUILDING_LAYER_PREFIX}roof`,
      filter: ["all", baseFilter, [">", HEIGHT, BODY_TOP]],
      paint: {
        "fill-extrusion-base": BODY_TOP,
        "fill-extrusion-height": HEIGHT,
        "fill-extrusion-color": ROOF,
        "fill-extrusion-opacity": 1,
        "fill-extrusion-vertical-gradient": true,
      },
    },
    "building-3d"
  );

  // Ẩn lớp khối đặc gốc
  map.setLayoutProperty("building-3d", "visibility", "none");
}
