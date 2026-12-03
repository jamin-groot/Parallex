import { test } from "node:test";
import assert from "node:assert/strict";
import { editAircraft, matchModel, newAircraft, parseFleetCsv, statusFor, type Aircraft, type ModelRevision } from "../lib/fleet";

const TODAY = "2026-12-03";
// Mirrors the model revisions in packages/fixtures.
const models: ModelRevision[] = [
  { id: "mr_px210_c", family: "PX-210 Kestrel", revision: "Rev C", category: "fixed-wing", title: "" },
  { id: "mr_qx4_b", family: "QX-4 Lark", revision: "Rev B", category: "multirotor", title: "" },
];
const ctx = { tenantId: "org_nw", models, taken: new Set(["PX-1024"]), today: TODAY, id: "ac_new" };
const input = { assetId: "px-1030", model: "PX-210 Rev C", base: "Hangar 1", airframeHours: "12.34", nextInspection: "2027-03-01", certificateExpiry: "2027-12-31" };

test("ADR 0007 register: normalizes the ID, matches the model by name and derives status", () => {
  const a = newAircraft(input, ctx) as Aircraft;
  assert.equal(a.assetId, "PX-1030");
  assert.equal(a.modelRevisionId, "mr_px210_c");
  assert.equal(a.airframeHours, 12.3);
  assert.equal(a.statusLabel, "In service");
  assert.equal(matchModel(models, "qx-4 lark rev b")?.id, "mr_qx4_b");
});

test("ADR 0007 register: rejects duplicates, bad IDs, unknown models and bad dates", () => {
  assert.match(newAircraft({ ...input, assetId: "PX-1024" }, ctx) as string, /already registered/);
  assert.match(newAircraft({ ...input, assetId: "PX1030" }, ctx) as string, /two letters/);
  assert.match(newAircraft({ ...input, model: "Concorde" }, ctx) as string, /unknown model/);
  assert.match(newAircraft({ ...input, nextInspection: "next week" }, ctx) as string, /YYYY-MM-DD/);
});

test("ADR 0007 status follows lifecycle and dates", () => {
  const base = { status: "active" as const, nextInspection: "2027-01-01", certificateExpiry: "2027-06-01" };
  assert.equal(statusFor(base, TODAY).statusLabel, "In service");
  assert.equal(statusFor({ ...base, nextInspection: "2026-11-01" }, TODAY).statusLabel, "Inspection due");
  assert.equal(statusFor({ ...base, certificateExpiry: "2026-12-01" }, TODAY).statusLabel, "Certificate expired");
  assert.equal(statusFor({ ...base, status: "inactive" }, TODAY).statusLabel, "Out of service");
  assert.equal(statusFor({ ...base, status: "retired", certificateExpiry: "2020-01-01" }, TODAY).statusLabel, "Retired");
});

test("ADR 0007 edit: hours only go up and retired is final", () => {
  const a = newAircraft(input, ctx) as Aircraft;
  const e = { base: "Hangar 2", airframeHours: "20", nextInspection: "2026-11-30", certificateExpiry: "2027-12-31", status: "active" };
  const b = editAircraft(a, e, TODAY) as Aircraft;
  assert.equal(b.base, "Hangar 2");
  assert.equal(b.statusLabel, "Inspection due");
  assert.match(editAircraft(b, { ...e, airframeHours: "5" }, TODAY) as string, /can't go down/);
  const r = editAircraft(b, { ...e, status: "retired" }, TODAY) as Aircraft;
  assert.match(editAircraft(r, e, TODAY) as string, /retired/);
});

test("ADR 0007 import: skips registered aircraft, and one bad row rejects the whole file", () => {
  const csv = "asset_id,model,base,airframe_hours,next_inspection,certificate_expiry\nPX-1024,PX-210 Rev C,H1,0,2027-01-01,2027-12-31\nQX-1040,QX-4 Lark Rev B,Depot,3,2027-01-01,2027-12-31";
  const ok = parseFleetCsv(csv, { ...ctx, id: (i) => `ac_${i}` });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.deepEqual(ok.add.map((a) => a.assetId), ["QX-1040"]);
    assert.deepEqual(ok.skipped, ["PX-1024"]);
  }
  const bad = parseFleetCsv(`${csv}\nQX-1041,QX-4 Lark Rev B,Depot,-1,2027-01-01,2027-12-31`, { ...ctx, id: (i) => `ac_${i}` });
  assert.ok(!bad.ok);
  if (!bad.ok) assert.match(bad.error, /Row 3/);
  const dup = parseFleetCsv("QX-1040,QX-4 Rev B,D,0,2027-01-01,2027-12-31\nQX-1040,QX-4 Rev B,D,0,2027-01-01,2027-12-31", { ...ctx, id: (i) => `ac_${i}` });
  assert.ok(!dup.ok);
});
