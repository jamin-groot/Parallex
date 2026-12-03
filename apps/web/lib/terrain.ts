/**
 * Terrain helpers for the 3D operations view (ADR 0005). Pure: tile maths, elevation decoding and sampling.
 *
 * Scene frame (shared with Google Photorealistic 3D Tiles after the ReorientationPlugin):
 *   +Y up, +Z north, +X west, origin on the ground at the scenario origin. Units are metres.
 */
import { MISSIONS, ZONES, toLL, toXY, type LonLat } from "./ops";

export const ELEVATION_URL = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
export const IMAGERY_URL = (z: number, x: number, y: number) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`;
export const GOOGLE_3D_ROOT = "https://tile.googleapis.com/v1/3dtiles/root.json";
/** EGM96 geoid height near the scenario origin; converts sea-level elevation to the ellipsoid heights Google tiles use. */
export const GEOID_N_M = -35;
export const DEM_Z = 15;
export const IMAGERY_Z = 16;

/** Fractional Web Mercator tile coordinates. */
export function tileOf([lon, lat]: LonLat, z: number) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { x: ((lon + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
}

/** Terrarium encoding (Mapzen / Tilezen): metres = R·256 + G + B/256 − 32768. */
export const decodeTerrarium = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;
/**
 * Ground or water surface height. Offshore pixels hold seabed depths and no-data values (down to −32768 m),
 * and aircraft altitude is above the surface, so anything below sea level is the sea surface.
 */
export const surfaceElevation = (m: number) => (m < 0 ? 0 : m);

/** Scene position for a geographic point at `up` metres. */
export function toScene(p: LonLat, up: number): [number, number, number] {
  const [e, n] = toXY(p);
  return [-e, up, n];
}
export const fromScene = (x: number, z: number): LonLat => toLL(-x, z);

/** Area the scenario uses, with a margin, in local metres (east/north). */
export function scenarioBounds(marginM = 300) {
  const pts = [...MISSIONS.flatMap((m) => [...m.route, ...(m.reroute?.via ?? [])]), ...ZONES.map((z) => z.center)].map(toXY);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { west: Math.min(...xs) - marginM, east: Math.max(...xs) + marginM, south: Math.min(...ys) - marginM, north: Math.max(...ys) + marginM };
}

/** Tiles at zoom `z` covering the local bounds. */
export function tileRange(b: ReturnType<typeof scenarioBounds>, z: number) {
  const nw = tileOf(toLL(b.west, b.north), z), se = tileOf(toLL(b.east, b.south), z);
  return { x0: Math.floor(nw.x), y0: Math.floor(nw.y), x1: Math.floor(se.x), y1: Math.floor(se.y) };
}

/** Elevation mosaic: tiles x0..x1, y0..y1 at zoom z, 256 px each, row-major metres. */
export interface DemGrid { z: number; x0: number; y0: number; cols: number; rows: number; data: Float32Array }

/** Bilinear elevation at a point, clamped to the mosaic edge. */
export function elevationAt(g: DemGrid, p: LonLat): number {
  const t = tileOf(p, g.z);
  const W = g.cols * 256, H = g.rows * 256;
  const px = Math.max(0, Math.min(W - 1.001, (t.x - g.x0) * 256 - 0.5));
  const py = Math.max(0, Math.min(H - 1.001, (t.y - g.y0) * 256 - 0.5));
  const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
  const v = (x: number, y: number) => g.data[y * W + x]!;
  return v(ix, iy) * (1 - fx) * (1 - fy) + v(ix + 1, iy) * fx * (1 - fy) + v(ix, iy + 1) * (1 - fx) * fy + v(ix + 1, iy + 1) * fx * fy;
}

/** Splits a polyline so no segment is longer than `stepM`, so lines at altitude follow the ground. */
export function densify(p: LonLat[], stepM = 25): LonLat[] {
  const out: LonLat[] = [];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!;
    const [ax, ay] = toXY(a), [bx, by] = toXY(b);
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / stepM));
    for (let k = 0; k < n; k++) out.push(toLL(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n));
  }
  if (p.length) out.push(p[p.length - 1]!);
  return out;
}
