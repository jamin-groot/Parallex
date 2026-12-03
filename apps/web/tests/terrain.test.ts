import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeTerrarium, densify, surfaceElevation, elevationAt, fromScene, scenarioBounds, tileOf, tileRange, toScene, type DemGrid } from "../lib/terrain";
import { BASE, distM, MISSIONS, toLL } from "../lib/ops";

test("terrarium decoding matches the published encoding", () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0);
  assert.equal(decodeTerrarium(128, 100, 128), 100.5);
  assert.equal(decodeTerrarium(127, 255, 0), -1);
  // Offshore no-data (R = G = B = 0) and seabed depths become the sea surface.
  assert.equal(surfaceElevation(decodeTerrarium(0, 0, 0)), 0);
  assert.equal(surfaceElevation(-687), 0);
  assert.equal(surfaceElevation(214), 214);
});

test("web mercator tile maths", () => {
  const t = tileOf([0, 0], 1);
  assert.deepEqual([t.x, t.y], [1, 1]);
  const b = tileOf(BASE, 15);
  // (−117.78353 + 180) / 360 × 2^15 = 5663.1
  assert.equal(Math.floor(b.x), 5663);
});

test("scene frame: +Y up, +Z north, +X west, round trip", () => {
  const north = toLL(0, 100), east = toLL(100, 0);
  const [nx, , nz] = toScene(north, 0), [ex, , ez] = toScene(east, 0);
  assert.ok(Math.abs(nx) < 1e-6 && Math.abs(nz - 100) < 1e-6);
  assert.ok(Math.abs(ex + 100) < 1e-6 && Math.abs(ez) < 1e-6);
  const [x, y, z] = toScene(BASE, 42);
  assert.equal(y, 42);
  assert.ok(distM(fromScene(x, z), BASE) < 0.01);
});

test("bilinear elevation on a synthetic mosaic", () => {
  const b = scenarioBounds();
  const r = tileRange(b, 15);
  const cols = r.x1 - r.x0 + 1, rows = r.y1 - r.y0 + 1, W = cols * 256;
  const data = new Float32Array(W * rows * 256);
  for (let y = 0; y < rows * 256; y++) for (let x = 0; x < W; x++) data[y * W + x] = x * 0.5; // ramp rising eastward
  const g: DemGrid = { z: 15, x0: r.x0, y0: r.y0, cols, rows, data };
  const west = elevationAt(g, toLL(-200, 0)), east = elevationAt(g, toLL(200, 0));
  assert.ok(east > west, "ramp should rise to the east");
  // 400 m at z15 is about 400 / 4.0 m per px ≈ 100 px, so ≈ 50 m of ramp
  assert.ok(Math.abs(east - west - 50) < 6, `ramp difference ${east - west}`);
});

test("routes are densified for drawing at altitude", () => {
  const d = densify(MISSIONS[0]!.route, 25);
  assert.ok(d.length > MISSIONS[0]!.route.length * 5);
  for (let i = 1; i < d.length; i++) assert.ok(distM(d[i - 1]!, d[i]!) <= 25.01);
  assert.ok(distM(d.at(-1)!, MISSIONS[0]!.route.at(-1)!) < 0.01);
});
