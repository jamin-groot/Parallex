"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findOrg, modelRevisions, studyAreasFor } from "@parallax/fixtures";
import { editAircraft, findInFleet, newAircraft, parseFleetCsv } from "./fleet";
import { mutate, read, resetStore, uid } from "./db";
import { actor, can } from "./session";
import { EPSG, RuleError, diffPages, docTransition, importPhase, keyPrefix, recordTransition, validLonLat, vincenty, type RecordAction } from "./domain";
import type { Db, Privilege, User } from "./types";
import { answer } from "./assistant";
import { buildCorpus, pinFor, visibleAnswer } from "./evidence";
import { cleanScope, fleetFacts, scopeQuery } from "./assistantScope";
import { COMMAND_LABEL, MISSIONS, commandBlock, tPlus, type CommandKind } from "./ops";
import { dispatchBlocks } from "./opsServer";

/**
 * Every mutation goes through `run`: resolve tenant from the route, resolve the acting member of that tenant,
 * check the privilege, apply the change inside one serialized write, append an audit event, then redirect
 * with a status message. Denials and rule violations are audited too. Nothing here trusts client-side checks.
 */
interface Ctx { user: User; tenantId: string; slug: string; back: string; fd: FormData }

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function ctx(fd: FormData): Promise<Ctx> {
  const org = findOrg(str(fd, "org"));
  if (!org) throw new Error("Unknown organization");
  const back = str(fd, "back");
  return { user: await actor(org.id), tenantId: org.id, slug: org.slug, back: back.startsWith(`/org/${org.slug}/`) ? back : `/org/${org.slug}/workspace`, fd };
}

function audit(db: Db, c: Ctx, action: string, object: string, result: "ok" | "denied", detail?: string) {
  db.audit.unshift({ id: uid("a"), tenantId: c.tenantId, at: new Date().toISOString(), actorId: c.user.id, role: c.user.roles.join("+"), action, object, result, detail });
}

function withMsg(path: string, key: "ok" | "error", msg: string) {
  const u = new URL(path, "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("error");
  u.searchParams.set(key, msg);
  return u.pathname + u.search;
}

/** Claims a retry token; returns false when this exact submission was already applied. */
function claim(db: Db, c: Ctx) {
  const k = str(c.fd, "idem");
  if (!k) return true;
  db.idem ??= [];
  if (db.idem.includes(k)) return false;
  db.idem.push(k);
  if (db.idem.length > 500) db.idem.splice(0, db.idem.length - 500);
  return true;
}

async function run(fd: FormData, privilege: Privilege, action: string, fn: (db: Db, c: Ctx) => { object: string; msg: string; detail?: string; to?: string }) {
  const c = await ctx(fd);
  let target = c.back, key: "ok" | "error" = "ok", msg = "";
  try {
    if (!can(c.user, privilege)) throw new RuleError(`${c.user.name} (${c.user.roles.join(", ")}) does not have ${privilege} permission.`);
    const out = await mutate((db) => {
      const r = fn(db, c);
      audit(db, c, action, r.object, "ok", r.detail);
      return r;
    });
    msg = out.msg;
    if (out.to) target = out.to;
  } catch (e) {
    if (!(e instanceof RuleError || (e as Error).message === "Not found")) throw e;
    key = "error";
    msg = (e as Error).message;
    await mutate((db) => audit(db, c, action, str(fd, "id") || "-", "denied", msg));
  }
  revalidatePath(`/org/${c.slug}`, "layout");
  redirect(withMsg(target, key, msg));
}

const own = <T extends { tenantId: string; id: string }>(rows: T[], c: Ctx, id: string) => {
  const r = rows.find((x) => x.id === id && x.tenantId === c.tenantId);
  if (!r) throw new RuleError("Not found");
  return r;
};

/* ---------------- Session (development personas) ---------------- */
export async function switchUser(fd: FormData) {
  const c = await ctx(fd);
  const db = await read();
  const u = db.users.find((x) => x.id === str(fd, "user") && x.tenantId === c.tenantId && x.active);
  if (u) (await cookies()).set("px_user", u.id, { httpOnly: true, sameSite: "lax", path: "/" });
  revalidatePath(`/org/${c.slug}`, "layout");
  redirect(withMsg(c.back, u ? "ok" : "error", u ? `Now acting as ${u.name}` : "That member is not active in this organization"));
}

/* ---------------- Engineering documents (P06) ---------------- */
export async function docSubmit(fd: FormData) {
  await run(fd, "submit", "document.submit", (db, c) => {
    const d = own(db.docs, c, str(fd, "id"));
    const r = d.revisions.find((x) => x.id === str(fd, "rev"));
    if (!r) throw new RuleError("Not found");
    const to = docTransition(r, "submit", c.user);
    if (to) { r.status = to; r.returnReason = undefined; }
    return { object: `${d.number} rev ${r.rev}`, msg: to ? `Rev ${r.rev} sent for review` : `Rev ${r.rev} is already in review` };
  });
}
export async function docDecide(fd: FormData) {
  const decision = str(fd, "decision") === "approve" ? "approve" : "return";
  await run(fd, "approve", `document.${decision}`, (db, c) => {
    const d = own(db.docs, c, str(fd, "id"));
    const r = d.revisions.find((x) => x.id === str(fd, "rev"));
    if (!r) throw new RuleError("Not found");
    const reason = str(fd, "reason");
    const to = docTransition(r, decision, c.user, reason);
    if (to === "approved") {
      const prev = d.revisions.find((x) => x.id === d.currentRevisionId);
      if (prev) prev.status = "superseded";
      r.status = "approved"; r.approvedBy = c.user.id; r.approvedAt = new Date().toISOString(); d.currentRevisionId = r.id;
    } else if (to === "returned") { r.status = "returned"; r.returnReason = reason; }
    return { object: `${d.number} rev ${r.rev}`, detail: reason || undefined, msg: !to ? "No change: already decided" : to === "approved" ? `Rev ${r.rev} approved and now current` : `Rev ${r.rev} returned to author` };
  });
}
export async function docNewDraft(fd: FormData) {
  await run(fd, "create", "document.draft", (db, c) => {
    const d = own(db.docs, c, str(fd, "id"));
    const open = d.revisions.find((x) => x.status === "draft" || x.status === "in_review" || x.status === "returned");
    if (open) return { object: `${d.number} rev ${open.rev}`, msg: `Rev ${open.rev} is already open`, to: `/org/${c.slug}/engineering/${d.id}?rev=${open.id}` };
    const base = d.revisions.find((x) => x.id === d.currentRevisionId) ?? d.revisions.at(-1)!;
    const rev = Math.max(...d.revisions.map((x) => x.rev)) + 1;
    const r = { id: uid("rev"), rev, status: "draft" as const, authorId: c.user.id, createdAt: new Date().toISOString(), note: "", pages: structuredClone(base.pages) };
    d.revisions.push(r);
    return { object: `${d.number} rev ${rev}`, msg: `Draft rev ${rev} created from rev ${base.rev}`, to: `/org/${c.slug}/engineering/${d.id}?rev=${r.id}` };
  });
}
export async function docSaveDraft(fd: FormData) {
  await run(fd, "update", "document.edit", (db, c) => {
    const d = own(db.docs, c, str(fd, "id"));
    const r = d.revisions.find((x) => x.id === str(fd, "rev"));
    if (!r) throw new RuleError("Not found");
    if (r.status !== "draft" && r.status !== "returned") throw new RuleError(`Rev ${r.rev} is ${r.status} and cannot be edited.`);
    r.note = str(fd, "note");
    r.pages = r.pages.map((p) => ({ ...p, heading: str(fd, `h${p.n}`) || p.heading, body: str(fd, `b${p.n}`) || p.body }));
    const nh = str(fd, "newHeading"), nb = str(fd, "newBody");
    if (nh && nb) r.pages.push({ n: r.pages.length + 1, heading: nh, body: nb });
    const base = d.revisions.find((x) => x.id === d.currentRevisionId);
    const changed = diffPages(base, r).filter((p) => p.change !== "same").length;
    return { object: `${d.number} rev ${r.rev}`, msg: `Draft saved: ${changed} page${changed === 1 ? "" : "s"} differ from the approved revision` };
  });
}
export async function commentAdd(fd: FormData) {
  await run(fd, "read", "comment.create", (db, c) => {
    const target = str(fd, "target");
    if (!db.docs.some((d) => d.id === target && d.tenantId === c.tenantId) && !db.records.some((r) => r.id === target && r.tenantId === c.tenantId)) throw new RuleError("Not found");
    const body = str(fd, "body");
    if (body.length < 2) throw new RuleError("Write a comment first.");
    if (!claim(db, c)) return { object: target, msg: "Comment already posted" };
    db.comments.push({ id: uid("c"), tenantId: c.tenantId, target, revisionId: str(fd, "rev") || undefined, authorId: c.user.id, at: new Date().toISOString(), body: body.slice(0, 2000), resolved: false });
    return { object: target, msg: "Comment posted" };
  });
}
export async function commentResolve(fd: FormData) {
  await run(fd, "update", "comment.resolve", (db, c) => {
    const cm = own(db.comments, c, str(fd, "id"));
    cm.resolved = !cm.resolved;
    return { object: cm.target, msg: cm.resolved ? "Comment resolved" : "Comment reopened" };
  });
}

/* ---------------- Maintenance and safety records (P07) ---------------- */
export async function recordCreate(fd: FormData) {
  await run(fd, "create", "record.create", (db, c) => {
    const kind = str(fd, "kind") as "inspection" | "service" | "safety";
    if (!["inspection", "service", "safety"].includes(kind)) throw new RuleError("Choose a record type.");
    const assetId = str(fd, "asset");
    if (!findInFleet(db, c.tenantId, assetId) || findInFleet(db, c.tenantId, assetId)?.status === "retired") throw new RuleError("Choose an aircraft in this organization.");
    const title = str(fd, "title"), due = str(fd, "due");
    if (title.length < 3) throw new RuleError("Give the record a title.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) throw new RuleError("Enter a due date.");
    const section = kind === "safety" ? "safety" : "maintenance";
    if (!claim(db, c)) return { object: title, msg: "Record already created", to: `/org/${c.slug}/${section}` };
    const prefix = kind === "inspection" ? "INS" : kind === "service" ? "SVC" : "SR";
    const n = 1 + Math.max(0, ...db.records.filter((r) => r.tenantId === c.tenantId && r.number.startsWith(prefix)).map((r) => Number(r.number.split("-")[1]) || 0));
    const id = uid("rec");
    db.records.push({ id, tenantId: c.tenantId, number: `${prefix}-${String(n).padStart(3, "0")}`, kind, title, assetId, status: "draft", authorId: c.user.id, createdAt: new Date().toISOString(), due, findings: "",
      severity: kind === "safety" ? ((str(fd, "severity") || "low") as "low" | "medium" | "high") : undefined, restrictedAttachments: kind === "safety" ? [] : undefined, actions: [], history: [], evidenceDocIds: [] });
    return { object: `${prefix}-${n}`, msg: "Draft record created", to: `/org/${c.slug}/${section}/${id}` };
  });
}
export async function recordEdit(fd: FormData) {
  await run(fd, "update", "record.edit", (db, c) => {
    const r = own(db.records, c, str(fd, "id"));
    if (r.status !== "draft" && r.status !== "returned") throw new RuleError(`${r.number} is ${r.status}; findings are locked.`);
    r.findings = str(fd, "findings").slice(0, 4000);
    const docs = fd.getAll("evidence").map(String).filter((id) => db.docs.some((d) => d.id === id && d.tenantId === c.tenantId));
    r.evidenceDocIds = docs;
    return { object: r.number, msg: "Findings saved" };
  });
}
export async function recordDecide(fd: FormData) {
  const action = str(fd, "decision") as RecordAction;
  if (!["submit", "accept", "return", "close"].includes(action)) throw new Error("bad decision");
  const priv: Privilege = action === "submit" ? "submit" : "approve";
  await run(fd, priv, `record.${action}`, (db, c) => {
    const r = own(db.records, c, str(fd, "id"));
    const reason = str(fd, "reason");
    const to = recordTransition(r, action, c.user, reason);
    if (to) { r.history.push({ at: new Date().toISOString(), by: c.user.id, from: r.status, to, reason: reason || undefined }); r.status = to; }
    return { object: r.number, detail: reason || undefined, msg: to ? `${r.number} ${to}` : `${r.number} was already ${r.status}` };
  });
}
export async function actionAdd(fd: FormData) {
  await run(fd, "create", "record.action.create", (db, c) => {
    const r = own(db.records, c, str(fd, "id"));
    if (r.status === "closed") throw new RuleError(`${r.number} is closed.`);
    const title = str(fd, "title"), due = str(fd, "due"), assignee = str(fd, "assignee");
    if (title.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw new RuleError("Corrective actions need a title and due date.");
    if (!db.users.some((u) => u.id === assignee && u.tenantId === c.tenantId)) throw new RuleError("Choose an assignee in this organization.");
    if (!claim(db, c)) return { object: r.number, msg: "Action already added" };
    r.actions.push({ id: uid("ca"), title, assigneeId: assignee, due, done: false });
    return { object: r.number, detail: title, msg: "Corrective action added" };
  });
}
export async function actionComplete(fd: FormData) {
  await run(fd, "update", "record.action.complete", (db, c) => {
    const r = own(db.records, c, str(fd, "id"));
    const a = r.actions.find((x) => x.id === str(fd, "action"));
    if (!a) throw new RuleError("Not found");
    if (a.done) return { object: r.number, msg: "Action was already complete" };
    const evidence = str(fd, "evidence");
    if (evidence.length < 3) throw new RuleError("Describe the evidence that the action is complete.");
    a.done = true; a.doneAt = new Date().toISOString(); a.evidence = evidence;
    return { object: r.number, detail: a.title, msg: "Corrective action completed" };
  });
}

/* ---------------- Survey ingest and measurement (P04, P05) ---------------- */
export async function importCreate(fd: FormData) {
  await run(fd, "create", "survey.import.create", (db, c) => {
    const p = own(db.projects, c, str(fd, "project"));
    const fileName = str(fd, "file");
    const format = str(fd, "format");
    if (!/^[\w.-]+\.(tif|tiff|las|laz|geojson|gpkg)$/i.test(fileName)) throw new RuleError("Use a GeoTIFF, LAS/LAZ, GeoJSON or GeoPackage file name.");
    const crs = str(fd, "crs");
    if (crs && !EPSG.test(crs)) throw new RuleError("Enter the CRS as EPSG:<code>, or leave it blank to review after validation.");
    if (!str(fd, "license")) throw new RuleError("Record the data license.");
    if (!claim(db, c)) return { object: fileName, msg: "Import already started" };
    db.imports.unshift({ id: uid("imp"), tenantId: c.tenantId, projectId: p.id, fileName, bytes: Math.max(1, Number(str(fd, "mb")) || 1) * 1048576, format, createdAt: new Date().toISOString(),
      crs: crs || null, crsReviewed: Boolean(crs), checksumOk: !/mismatch/i.test(fileName), failedDerivative: /corrupt/i.test(fileName), authorId: c.user.id,
      datasetName: str(fd, "name") || fileName, captureDate: str(fd, "captured") || new Date().toISOString().slice(0, 10), license: str(fd, "license") });
    return { object: fileName, msg: "Import started" };
  });
}
export async function importReviewCrs(fd: FormData) {
  await run(fd, "update", "survey.import.crs", (db, c) => {
    const r = own(db.imports, c, str(fd, "id"));
    const crs = str(fd, "crs").toUpperCase();
    if (!EPSG.test(crs)) throw new RuleError("Enter the CRS as EPSG:<code>, for example EPSG:26911.");
    if (r.crsReviewed && r.crs === crs) return { object: r.fileName, msg: "CRS already confirmed" };
    r.crs = crs; r.crsReviewed = true; r.reviewedAt = new Date().toISOString();
    return { object: r.fileName, detail: crs, msg: `CRS confirmed as ${crs}; processing resumed` };
  });
}
export async function importRetry(fd: FormData) {
  await run(fd, "update", "survey.import.retry", (db, c) => {
    const r = own(db.imports, c, str(fd, "id"));
    if (importPhase(r, Date.now()).phase !== "failed" || !r.checksumOk) throw new RuleError("Only a failed derivative build can be retried.");
    r.failedDerivative = false; r.reviewedAt = new Date().toISOString(); r.crsReviewed = true;
    return { object: r.fileName, msg: "Retrying derivative build from the stored source" };
  });
}
export async function importCancel(fd: FormData) {
  await run(fd, "update", "survey.import.cancel", (db, c) => {
    const r = own(db.imports, c, str(fd, "id"));
    if (r.publishedAt) throw new RuleError("Published datasets are immutable; supersede them with a new import instead.");
    r.canceled = true;
    return { object: r.fileName, msg: "Import canceled" };
  });
}
export async function importPublish(fd: FormData) {
  await run(fd, "publish", "survey.dataset.publish", (db, c) => {
    const r = own(db.imports, c, str(fd, "id"));
    if (r.publishedAt) return { object: r.fileName, msg: "Already published" };
    if (importPhase(r, Date.now()).phase !== "ready") throw new RuleError("Only imports that are ready for review can be published.");
    const prior = db.datasets.filter((d) => d.tenantId === c.tenantId && d.projectId === r.projectId && d.name === r.datasetName);
    prior.forEach((d) => (d.status = "superseded"));
    const id = uid("ds");
    const type = /\.(las|laz)$/i.test(r.fileName) ? "pointcloud" : /\.(geojson|gpkg)$/i.test(r.fileName) ? "vector" : "dem";
    db.datasets.push({ id, tenantId: c.tenantId, projectId: r.projectId, name: r.datasetName, type, version: prior.length + 1, captureDate: r.captureDate, crs: r.crs!, resolution: "from source", license: r.license, source: `Import ${r.fileName}`, status: "published" });
    r.publishedAt = new Date().toISOString(); r.datasetId = id;
    return { object: `${r.datasetName} v${prior.length + 1}`, msg: `Published ${r.datasetName} version ${prior.length + 1}` };
  });
}
export async function measurementSave(fd: FormData) {
  await run(fd, "create", "survey.measurement.create", (db, c) => {
    const p = own(db.projects, c, str(fd, "project"));
    const a: [number, number] = [Number(str(fd, "lon1")), Number(str(fd, "lat1"))];
    const b: [number, number] = [Number(str(fd, "lon2")), Number(str(fd, "lat2"))];
    if (!validLonLat(a) || !validLonLat(b) || !str(fd, "lon1") || !str(fd, "lon2")) throw new RuleError("Enter both points as decimal longitude and latitude.");
    const label = str(fd, "label") || "Untitled length";
    if (!claim(db, c)) return { object: label, msg: "Measurement already saved" };
    const value = Math.round(vincenty(a, b) * 10) / 10;
    db.measurements.unshift({ id: uid("m"), tenantId: c.tenantId, projectId: p.id, label, kind: "length", inputs: [a, b], method: "Vincenty inverse", ellipsoid: "WGS 84", value, units: "m", uncertainty: "±0.6 m (imagery GSD)", createdAt: new Date().toISOString(), authorId: c.user.id });
    return { object: label, detail: `${value} m`, msg: `Saved ${label}: ${value.toLocaleString("en-US")} m` };
  });
}

/* ---------------- Reports (P10) ---------------- */
export async function reportSaveDraft(fd: FormData) {
  await run(fd, "update", "report.edit", (db, c) => {
    const r = own(db.reports, c, str(fd, "id"));
    r.draft = r.draft.map((s) => ({ ...s, heading: str(fd, `h_${s.id}`) || s.heading, body: str(fd, `b_${s.id}`) || s.body }));
    return { object: r.title, msg: "Draft saved" };
  });
}
export async function reportPublish(fd: FormData) {
  await run(fd, "publish", "report.publish", (db, c) => {
    const r = own(db.reports, c, str(fd, "id"));
    if (!claim(db, c)) return { object: r.title, msg: "Edition already published" };
    const last = r.editions.at(-1);
    if (last && JSON.stringify(last.sections.map((s) => [s.heading, s.body])) === JSON.stringify(r.draft.map((s) => [s.heading, s.body]))) throw new RuleError("The draft matches the last edition; there is nothing new to publish.");
    const refs = [...new Set(r.draft.flatMap((s) => s.sourcePins))];
    const pins = refs.map((ref) => {
      const [id, rev] = ref.split("@");
      const rec = db.records.find((x) => x.id === id && x.tenantId === c.tenantId);
      if (rec) return { ref, label: rec.number, revision: `${rec.status} ${new Date().toISOString().slice(0, 10)}` };
      const doc = db.docs.find((x) => x.id === id && x.tenantId === c.tenantId);
      const dr = doc?.revisions.find((x) => x.id === (rev ?? doc.currentRevisionId));
      if (doc && dr) return { ref, label: doc.number, revision: `rev ${dr.rev}` };
      throw new RuleError(`Source ${ref} is no longer available; remove the pin before publishing.`);
    });
    const n = (last?.n ?? 0) + 1;
    r.editions.push({ id: uid("ed"), n, publishedAt: new Date().toISOString(), publishedBy: c.user.id, sections: structuredClone(r.draft), pins });
    return { object: `${r.title} edition ${n}`, msg: `Edition ${n} published. It will not change when sources change.`, to: `/org/${c.slug}/reports/${r.id}?edition=${n}` };
  });
}
export async function scheduleToggle(fd: FormData) {
  await run(fd, "publish", "report.schedule.toggle", (db, c) => {
    const r = own(db.reports, c, str(fd, "id"));
    const s = r.schedules.find((x) => x.id === str(fd, "schedule"));
    if (!s) throw new RuleError("Not found");
    s.active = str(fd, "active") === "1";
    return { object: `${r.title} · ${s.label}`, msg: s.active ? "Schedule resumed" : "Schedule paused" };
  });
}

/* ---------------- Administration (P12, P13) ---------------- */
export async function memberToggle(fd: FormData) {
  await run(fd, "administer", "member.toggle", (db, c) => {
    const u = own(db.users, c, str(fd, "id"));
    if (u.id === c.user.id) throw new RuleError("You cannot deactivate your own membership.");
    const active = str(fd, "active") === "1";
    if (!active && u.roles.includes("owner") && db.users.filter((x) => x.tenantId === c.tenantId && x.active && x.roles.includes("owner")).length < 2) throw new RuleError("An organization needs at least one active owner.");
    u.active = active;
    return { object: u.name, msg: `${u.name} ${active ? "reactivated" : "deactivated"}` };
  });
}
export async function keyRevoke(fd: FormData) {
  await run(fd, "administer", "apikey.revoke", (db, c) => {
    const k = own(db.apiKeys, c, str(fd, "id"));
    if (k.revokedAt) return { object: k.name, msg: "Key was already revoked" };
    k.revokedAt = new Date().toISOString();
    return { object: `${k.name} (${k.prefix}…)`, msg: `${k.name} revoked` };
  });
}
export async function resetDemo(fd: FormData) {
  const c = await ctx(fd);
  if (!can(c.user, "administer")) redirect(withMsg(c.back, "error", "Only administrators can reset demo data."));
  await resetStore();
  revalidatePath(`/org/${c.slug}`, "layout");
  redirect(withMsg(c.back, "ok", "Demo data restored to the seed"));
}

/** API key creation returns the secret to the caller exactly once; only a hash is stored. */
export async function keyCreate(_prev: { secret?: string; error?: string; name?: string }, fd: FormData): Promise<{ secret?: string; error?: string; name?: string }> {
  const c = await ctx(fd);
  const name = str(fd, "name");
  const scopes = fd.getAll("scope").map(String).filter((s) => ["aircraft:read", "records:read", "records:write", "surveys:read", "reports:read"].includes(s));
  const days = Math.min(365, Math.max(1, Number(str(fd, "days")) || 90));
  if (!can(c.user, "administer")) { await mutate((db) => audit(db, c, "apikey.create", name || "-", "denied", "missing administer")); return { error: "You need the administer permission to create keys." }; }
  if (name.length < 3 || !scopes.length) return { error: "Give the key a name and at least one scope." };
  const secret = `pxk_${randomBytes(24).toString("base64url")}`;
  const created = await mutate((db) => {
    if (!claim(db, c)) return false;
    db.apiKeys.unshift({ id: uid("key"), tenantId: c.tenantId, name, prefix: keyPrefix(secret), hash: `sha256:${createHash("sha256").update(secret).digest("hex")}`, scopes, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + days * 864e5).toISOString() });
    audit(db, c, "apikey.create", `${name} (${keyPrefix(secret)}…)`, "ok", scopes.join(" "));
    return true;
  });
  revalidatePath(`/org/${c.slug}/admin`);
  return created ? { secret, name } : { error: "This request was already processed. Create a new key if you did not copy the secret." };
}

/* ---------------- Assistant (P11) ---------------- */
export async function assistantAsk(fd: FormData) {
  const c = await ctx(fd);
  const question = str(fd, "q").slice(0, 600);
  const raw = Object.fromEntries(["asset", "component", "project", "report", "doc", "record"].map((k) => [k, str(fd, k) || undefined]));
  const base = `/org/${c.slug}/assistant`;
  if (question.length < 3) redirect(withMsg(`${base}?${new URLSearchParams(raw as Record<string, string>)}`, "error", "Type a question first."));
  const db = await read();
  const { scope, label } = cleanScope(raw, db, c.tenantId);
  const fleet = fleetFacts(db, c.tenantId);
  // Permission filter happens here, from the member's own roles, before anything reaches the model.
  const corpus = buildCorpus(db, c.user, fleet, c.slug);
  const out = await answer(corpus, question, scope, label, fleet);
  const id = uid("ans");
  const saved = await mutate((d) => {
    if (!claim(d, c)) return false;
    d.answers ??= [];
    d.answers.unshift({ id, tenantId: c.tenantId, userId: c.user.id, at: new Date().toISOString(), question, scope, state: out.state, text: out.text, citations: out.citations, notes: out.notes, clarify: out.clarify, engine: out.engine });
    audit(d, c, "assistant.ask", `${out.state} · ${out.citations.length} citations`, "ok", `engine ${out.engine}; sources ${out.citations.map((x) => x.source).join(" ") || "none"}`);
    return true;
  });
  revalidatePath(base);
  const qs = scopeQuery(scope);
  redirect(saved ? `${base}?${qs ? `${qs}&` : ""}a=${id}` : `${base}?${qs}`);
}

export async function assistantToReport(fd: FormData) {
  await run(fd, "update", "assistant.draft_to_report", (db, c) => {
    const a = (db.answers ?? []).find((x) => x.id === str(fd, "answer") && x.tenantId === c.tenantId && x.userId === c.user.id);
    if (!a) throw new RuleError("Not found");
    const r = own(db.reports, c, str(fd, "report"));
    const corpus = buildCorpus(db, c.user, fleetFacts(db, c.tenantId), c.slug);
    if ("withheld" in visibleAnswer(a, c.user, corpus)) throw new RuleError("A source this answer relied on is no longer available to you, so it cannot be drafted into a report.");
    if (a.state === "insufficient" || a.state === "clarify" || !a.citations.length) throw new RuleError("Only answers backed by citations can be drafted into a report.");
    if (a.draftedTo === r.id) return { object: r.title, msg: "Already added to that report's draft", to: `/org/${c.slug}/reports/${r.id}` };
    const sectionId = uid("s");
    r.draft.push({
      id: sectionId,
      heading: a.question.length > 80 ? `${a.question.slice(0, 77)}…` : a.question,
      body: `${a.text.replace(/\s*\[\d+\]/g, "").replace(/^From approved sources:\n?/, "").replace(/\n/g, " ").trim()} (Drafted with the assistant from ${a.citations.map((x) => x.title).join("; ")}. Review before publishing.)`,
      sourcePins: [...new Set(a.citations.map((x) => pinFor(x.source)).filter((x): x is string => Boolean(x)))],
    });
    a.draftedTo = r.id;
    return { object: `${r.title} draft`, detail: `from answer ${a.id}`, msg: "Added to the report draft. Review it there; publishing stays with you.", to: `/org/${c.slug}/reports/${r.id}` };
  });
}

/* ---------- Simulated operations (ADR 0004): responses to the operator's own simulated flights ---------- */
const KINDS: CommandKind[] = ["hold", "resume", "reroute", "land"];

export async function opsCommand(fd: FormData) {
  return run(fd, "update", "ops.command", (db, c) => {
    const flightId = str(fd, "flight");
    const kind = str(fd, "kind") as CommandKind;
    const atS = Math.round(Number(str(fd, "t")));
    if (!KINDS.includes(kind)) throw new RuleError("Unknown response");
    const m = MISSIONS.find((x) => x.id === flightId);
    if (!m) throw new RuleError("Not found");
    const mine = (db.ops ??= []).filter((x) => x.tenantId === c.tenantId);
    if (!claim(db, c)) return { object: flightId, msg: `${COMMAND_LABEL[kind]} for ${flightId} was already recorded`, detail: "duplicate submission ignored" };
    const why = commandBlock(m, mine, kind, atS, dispatchBlocks(db, c.tenantId)[flightId]);
    if (why) throw new RuleError(why);
    db.ops.push({ id: uid("op"), tenantId: c.tenantId, flightId, kind, atS, by: c.user.id, at: new Date().toISOString() });
    return { object: flightId, msg: `${COMMAND_LABEL[kind]} sent to ${flightId} at ${tPlus(atS)} (simulation)`, detail: `${kind} at ${tPlus(atS)}` };
  });
}

export async function opsRestart(fd: FormData) {
  return run(fd, "update", "ops.restart", (db, c) => {
    const n = (db.ops ?? []).filter((x) => x.tenantId === c.tenantId).length;
    db.ops = (db.ops ?? []).filter((x) => x.tenantId !== c.tenantId);
    return { object: "scenario", msg: "Scenario restarted", detail: `${n} responses cleared` };
  });
}

/* ---------------- Aircraft registry (ADR 0007) ---------------- */
const today = () => new Date().toISOString().slice(0, 10);
const fleetCtx = (db: Db, c: Ctx) => ({ tenantId: c.tenantId, models: modelRevisions, taken: new Set((db.aircraft ?? []).filter((a) => a.tenantId === c.tenantId).map((a) => a.assetId)), today: today() });

export async function aircraftRegister(fd: FormData) {
  await run(fd, "create", "aircraft.register", (db, c) => {
    const input = { assetId: str(fd, "assetId"), model: str(fd, "model"), base: str(fd, "base"), airframeHours: str(fd, "hours") || "0", nextInspection: str(fd, "nextInspection"), certificateExpiry: str(fd, "certificateExpiry") };
    const ac = fleetCtx(db, c);
    if (!claim(db, c)) return { object: input.assetId, msg: `${input.assetId.toUpperCase()} is already registered` };
    const a = newAircraft(input, { ...ac, id: uid("ac") });
    if (typeof a === "string") throw new RuleError(a);
    (db.aircraft ??= []).push(a);
    return { object: a.assetId, msg: `${a.assetId} registered`, detail: `${a.modelRevisionId} at ${a.base}`, to: `/org/${c.slug}/aircraft?edit=${a.assetId}` };
  });
}

export async function aircraftEdit(fd: FormData) {
  await run(fd, "update", "aircraft.edit", (db, c) => {
    const a = findInFleet(db, c.tenantId, str(fd, "assetId"));
    if (!a) throw new RuleError("Not found");
    const next = editAircraft(a, { base: str(fd, "base"), airframeHours: str(fd, "hours"), nextInspection: str(fd, "nextInspection"), certificateExpiry: str(fd, "certificateExpiry"), status: str(fd, "status") }, today());
    if (typeof next === "string") throw new RuleError(next);
    const changed = (["base", "airframeHours", "nextInspection", "certificateExpiry", "status"] as const).filter((k) => a[k] !== next[k]);
    Object.assign(a, next);
    return { object: a.assetId, msg: changed.length ? `${a.assetId} updated` : "No changes to save", detail: changed.join(", ") || "no change" };
  });
}

export async function aircraftImport(fd: FormData) {
  await run(fd, "create", "aircraft.import", (db, c) => {
    const ac = fleetCtx(db, c);
    if (!claim(db, c)) return { object: "CSV", msg: "That import was already applied" };
    const r = parseFleetCsv(str(fd, "csv"), { ...ac, id: () => uid("ac") });
    if (!r.ok) throw new RuleError(r.error);
    (db.aircraft ??= []).push(...r.add);
    const msg = r.add.length ? `Imported ${r.add.length} aircraft${r.skipped.length ? `; skipped ${r.skipped.length} already registered` : ""}` : `Nothing new: ${r.skipped.length === 1 ? `${r.skipped[0]} is` : `all ${r.skipped.length} aircraft are`} already registered`;
    return { object: `${r.add.length} aircraft`, msg, detail: [...r.add.map((a) => a.assetId), ...r.skipped.map((x) => `${x} (skipped)`)].join(" ") };
  });
}

/* ---------------- Study-area comparisons ---------------- */
export async function comparisonSave(fd: FormData) {
  await run(fd, "create", "comparison.save", (db, c) => {
    const area = studyAreasFor(c.tenantId).find((x) => x.id === str(fd, "area"));
    if (!area) throw new RuleError("Not found");
    const from = str(fd, "from"), to = str(fd, "to");
    if (!area.acquisitions.includes(from) || !area.acquisitions.includes(to)) throw new RuleError("Choose two acquisitions of this study area.");
    if (from === to) throw new RuleError("Choose two different acquisitions to compare.");
    if (!claim(db, c)) return { object: area.code, msg: "Comparison already saved" };
    const elev = Number(str(fd, "elev")), slope = Number(str(fd, "slope"));
    (db.comparisons ??= []).unshift({
      id: uid("cmp"), tenantId: c.tenantId, areaId: area.id, areaCode: area.code, from, to, point: area.center,
      elevationM: Number.isFinite(elev) ? elev : 0, slopeDeg: Number.isFinite(slope) ? slope : 0, note: str(fd, "note").slice(0, 280), by: c.user.id, at: new Date().toISOString(),
    });
    return { object: area.code, msg: `Comparison saved: ${area.code} ${from} vs ${to}`, detail: `${from} vs ${to}` };
  });
}
