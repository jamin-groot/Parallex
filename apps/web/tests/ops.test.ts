import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MISSIONS, ZONES, alertsAt, commandBlock, dispatchBlock, distM, distToPath, simulate, SCENARIO_END_S, type OpsCommand,
} from "../lib/ops";

const TODAY = "2026-12-03";
// Mirrors the Northwind fleet fixture (packages/fixtures).
const fleet = [
  { assetId: "PX-1024", status: "active", nextInspection: "2026-12-11", certificateExpiry: "2027-04-30" },
  { assetId: "QX-1023", status: "active", nextInspection: "2026-12-19", certificateExpiry: "2027-08-14" },
  { assetId: "TV-1022", status: "active", nextInspection: "2026-12-05", certificateExpiry: "2027-01-09" },
  { assetId: "PX-1021", status: "inactive", nextInspection: "2026-11-28", certificateExpiry: "2026-12-20" },
];
const blocked = Object.fromEntries(MISSIONS.map((m) => [m.id, dispatchBlock(fleet.find((a) => a.assetId === m.assetId), TODAY)]));
const m = (id: string) => MISSIONS.find((x) => x.id === id)!;
const cmd = (flightId: string, kind: OpsCommand["kind"], atS: number): OpsCommand => ({ id: `${flightId}-${kind}-${atS}`, tenantId: "org_nw", flightId, kind, atS, by: "u_ana", at: "2026-12-03T15:00:00Z" });
const ids = (cmds: OpsCommand[], t: number) => alertsAt(MISSIONS, cmds, t, blocked).map((a) => a.id);

test("only airworthy aircraft are dispatched", () => {
  assert.equal(blocked["F-101"], null);
  assert.match(blocked["F-104"]!, /Inspection overdue since 2026-11-28/);
  const s = simulate(m("F-104"), [], 400, blocked["F-104"]);
  assert.equal(s.phase, "blocked");
  assert.equal(commandBlock(m("F-104"), [], "hold", 400, blocked["F-104"])?.startsWith("F-104 is grounded"), true);
});

test("the simulation is deterministic and follows the route", () => {
  const a = simulate(m("F-101"), [], 200), b = simulate(m("F-101"), [], 200);
  assert.deepEqual(a, b);
  assert.equal(simulate(m("F-102"), [], 100).phase, "scheduled");
  assert.ok(distToPath(a.pos, m("F-101").route) < 0.5, "aircraft left its planned route");
  const end = simulate(m("F-101"), [], SCENARIO_END_S);
  assert.equal(end.phase, "landed");
  assert.ok(distM(end.pos, m("F-101").route.at(-1)!) < 1);
});

test("a restriction is predicted before entry, and the planned diversion clears it", () => {
  const first = alertsAt(MISSIONS, [], 150, blocked).find((a) => a.id === "zone:F-102:z_h1");
  assert.ok(first, "no zone alert at T+02:30");
  assert.ok(first.inS > 0 && first.severity === "caution", "alert should come before entry");
  assert.deepEqual(first.suggest.map((s) => s.kind), ["reroute", "hold", "land"]);

  const cmds = [cmd("F-102", "reroute", 150)];
  const h1 = ZONES.find((z) => z.id === "z_h1")!;
  for (let t = 150; t <= SCENARIO_END_S; t += 5) {
    assert.ok(!ids(cmds, t).includes("zone:F-102:z_h1"), `zone alert still raised at ${t}`);
    const s = simulate(m("F-102"), cmds, t);
    if (s.phase !== "landed") assert.ok(distM(s.pos, h1.center) > h1.radiusM, `inside H1 at ${t}`);
  }
  assert.equal(simulate(m("F-102"), cmds, SCENARIO_END_S).rerouted, true);
});

test("a hold freezes position but keeps draining battery; resume continues", () => {
  const cmds = [cmd("F-101", "hold", 100)];
  const a = simulate(m("F-101"), cmds, 120), b = simulate(m("F-101"), cmds, 180);
  assert.equal(b.phase, "holding");
  assert.deepEqual(a.pos, b.pos);
  assert.ok(b.battery < a.battery);
  const c = simulate(m("F-101"), [...cmds, cmd("F-101", "resume", 180)], 200);
  assert.equal(c.phase, "airborne");
  assert.ok(distM(c.pos, b.pos) > 200);
});

test("the conflict and low battery are predicted, and returning the weaker flight clears both", () => {
  const at = alertsAt(MISSIONS, [], 255, blocked);
  const sep = at.find((a) => a.kind === "separation")!;
  assert.deepEqual(sep.flights, ["F-101", "F-103"]);
  assert.ok(sep.inS > 0);
  assert.deepEqual(sep.suggest[0], { flightId: "F-103", kind: "hold" }, "the flight with less battery margin should give way");
  assert.ok(at.some((a) => a.id === "bat:F-103"));

  const cmds = [cmd("F-102", "reroute", 150), cmd("F-103", "land", 255)];
  for (let t = 255; t <= SCENARIO_END_S; t += 5) assert.deepEqual(ids(cmds, t), [], `alerts at ${t}`);
  const home = simulate(m("F-103"), cmds, SCENARIO_END_S);
  assert.equal(home.phase, "landed");
  assert.ok(home.battery >= 15, "landed below reserve");
});

test("responses are validated against the simulated state", () => {
  assert.match(commandBlock(m("F-102"), [], "hold", 100)!, /not taken off/);
  assert.match(commandBlock(m("F-101"), [], "reroute", 100)!, /no planned diversion/);
  assert.match(commandBlock(m("F-101"), [], "resume", 100)!, /not holding/);
  assert.match(commandBlock(m("F-101"), [cmd("F-101", "hold", 90)], "hold", 100)!, /already holding/);
  assert.match(commandBlock(m("F-103"), [cmd("F-103", "land", 200)], "land", 210)!, /already returning/);
  assert.match(commandBlock(m("F-101"), [], "hold", SCENARIO_END_S)!, /already landed/);
  assert.match(commandBlock(m("F-101"), [], "hold", 99999)!, /out of range/);
  assert.equal(commandBlock(m("F-101"), [], "hold", 100), null);
  // A response later in the scenario does not change what happened earlier (replay is consistent).
  assert.deepEqual(simulate(m("F-101"), [cmd("F-101", "hold", 300)], 200), simulate(m("F-101"), [], 200));
});
