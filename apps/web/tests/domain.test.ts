import { test } from "node:test";
import assert from "node:assert/strict";
import { diffPages, docTransition, importPhase, nextRun, recordTransition, RuleError, vincenty } from "../lib/domain";
import { seed } from "../lib/seed";

const db = seed();
const user = (id: string) => db.users.find((u) => u.id === id)!;
const rec = (n: string) => structuredClone(db.records.find((r) => r.number === n)!);

test("P07 record: author cannot accept their own submission", () => {
  assert.throws(() => recordTransition(rec("SVC-118"), "accept", user("u_ana")), RuleError);
  assert.equal(recordTransition(rec("SVC-118"), "accept", user("u_ben")), "accepted");
});
test("P07 record: return requires a reason", () => {
  assert.throws(() => recordTransition(rec("SVC-118"), "return", user("u_ben"), ""), /reason/);
  assert.equal(recordTransition(rec("SVC-118"), "return", user("u_ben"), "Missing torque photo"), "returned");
});
test("P07 record: repeated transition is an idempotent no-op", () => {
  assert.equal(recordTransition(rec("INS-330"), "close", user("u_ben")), null);
});
test("P07 record: cannot submit without findings; cannot close with open actions", () => {
  assert.throws(() => recordTransition(rec("INS-335"), "submit", user("u_ana")), /findings/);
  const sr = rec("SR-014");
  assert.throws(() => recordTransition(sr, "close", user("u_dee")), /corrective/);
  sr.actions.forEach((a) => (a.done = true));
  assert.equal(recordTransition(sr, "close", user("u_dee")), "closed");
});
test("P07 record: illegal jump is refused", () => {
  assert.throws(() => recordTransition(rec("INS-335"), "close", user("u_ben")), /cannot be closed/);
});

test("P06 document: approved revisions cannot be resubmitted; author cannot approve", () => {
  const mm = db.docs.find((d) => d.id === "doc_mm")!;
  assert.throws(() => docTransition(mm.revisions[1]!, "submit", user("u_ana")), RuleError);
  const ipc = db.docs.find((d) => d.id === "doc_ipc")!.revisions[0]!;
  assert.throws(() => docTransition(ipc, "approve", user("u_ana")), /authored/);
  assert.equal(docTransition(ipc, "approve", user("u_ben")), "approved");
});
test("P06 document: page diff marks added and changed pages", () => {
  const mm = db.docs.find((d) => d.id === "doc_mm")!;
  const changes = diffPages(mm.revisions[0], mm.revisions[1]!).map((p) => p.change);
  assert.deepEqual(changes, ["same", "same", "changed", "added"]);
});

test("P04 import: phases derive from time; unknown CRS quarantines; publish state is terminal", () => {
  const r = structuredClone(db.imports[0]!);
  const t0 = Date.parse(r.createdAt);
  assert.equal(importPhase(r, t0 + 1000).phase, "uploading");
  assert.equal(importPhase(r, t0 + 4000).phase, "validating");
  assert.equal(importPhase(r, t0 + 60_000).phase, "quarantined");
  r.crs = "EPSG:26911"; r.crsReviewed = true; r.reviewedAt = new Date(t0 + 60_000).toISOString();
  assert.equal(importPhase(r, t0 + 62_000).phase, "processing");
  assert.equal(importPhase(r, t0 + 70_000).phase, "ready");
  r.publishedAt = new Date(t0 + 80_000).toISOString();
  assert.equal(importPhase(r, t0 + 90_000).phase, "published");
});
test("P04 import: failed derivative is reported as retryable", () => {
  const r = { ...structuredClone(db.imports[0]!), crs: "EPSG:4326", crsReviewed: true, failedDerivative: true };
  assert.equal(importPhase(r, Date.parse(r.createdAt) + 60_000).phase, "failed");
});

test("P05 measurement: Vincenty matches reference geodesics", () => {
  // Flinders Peak → Buninyong (Vincenty 1975 test line): 54 972.271 m
  const d = vincenty([144.42486788888, -37.95103341666], [143.92649552777, -37.65282113888]);
  assert.ok(Math.abs(d - 54972.271) < 0.01, `got ${d}`);
  assert.equal(vincenty([10, 10], [10, 10]), 0);
  const seeded = db.measurements[0]!;
  assert.ok(Math.abs(vincenty(seeded.inputs[0]!, seeded.inputs[1]!) - seeded.value) < 0.1);
});

test("P10 schedule: next run respects the schedule's time zone across DST", () => {
  const winter = nextRun("0 9 1 * *", "America/Los_Angeles", Date.parse("2026-12-03T00:00:00Z"));
  assert.equal(new Date(winter).toISOString(), "2027-01-01T17:00:00.000Z");
  const summer = nextRun("0 9 1 * *", "America/Los_Angeles", Date.parse("2027-06-15T00:00:00Z"));
  assert.equal(new Date(summer).toISOString(), "2027-07-01T16:00:00.000Z");
});

test("Tenancy: every seeded row carries a tenant and Highline rows are separate", () => {
  for (const k of ["users", "docs", "comments", "records", "projects", "datasets", "imports", "measurements", "reports", "apiKeys", "audit"] as const)
    for (const row of db[k]) assert.ok(["org_nw", "org_hl"].includes((row as { tenantId: string }).tenantId), `${k} row without tenant`);
  assert.ok(db.records.some((r) => r.tenantId === "org_hl"));
});
