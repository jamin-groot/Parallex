/* Pure domain rules shared by server actions, pages and unit tests. No I/O, no framework imports. */
import type { DocPage, DocRevision, ImportRun, MaintRecord, RecordStatus, User } from "./types";

export class RuleError extends Error {}

/* ---------- Record lifecycle (Master PRD §4: draft → submitted → accepted → closed, with return) ---------- */
export type RecordAction = "submit" | "accept" | "return" | "close";
const RECORD_FLOW: Record<RecordAction, { from: RecordStatus[]; to: RecordStatus }> = {
  submit: { from: ["draft", "returned"], to: "submitted" },
  accept: { from: ["submitted"], to: "accepted" },
  return: { from: ["submitted"], to: "returned" },
  close: { from: ["accepted"], to: "closed" },
};

/** Returns the next status, `null` when the request is a harmless repeat, or throws a RuleError. */
export function recordTransition(rec: MaintRecord, action: RecordAction, actor: User, reason?: string): RecordStatus | null {
  const flow = RECORD_FLOW[action];
  if (rec.status === flow.to) return null; // idempotent retry
  if (!flow.from.includes(rec.status)) throw new RuleError(`${rec.number} is ${rec.status}; it cannot be ${pastTense(action)}.`);
  if ((action === "accept" || action === "return") && rec.authorId === actor.id) throw new RuleError("You cannot review a record you authored.");
  if (action === "submit" && !rec.findings.trim()) throw new RuleError("Add findings before submitting.");
  if (action === "return" && (reason ?? "").trim().length < 5) throw new RuleError("A return needs a reason of at least 5 characters.");
  if (action === "close" && rec.actions.some((a) => !a.done)) throw new RuleError("Complete every corrective action before closing.");
  return flow.to;
}
const pastTense = (a: RecordAction) => ({ submit: "submitted", accept: "accepted", return: "returned", close: "closed" })[a];

export const isOverdue = (rec: MaintRecord, now: Date) => rec.status !== "closed" && rec.status !== "accepted" && rec.due < now.toISOString().slice(0, 10);

/* ---------- Document revisions (P06): approved and superseded revisions are immutable ---------- */
export const isEditable = (r: DocRevision) => r.status === "draft" || r.status === "returned";
export function docTransition(r: DocRevision, action: "submit" | "approve" | "return", actor: User, reason?: string): DocRevision["status"] | null {
  const to = action === "submit" ? "in_review" : action === "approve" ? "approved" : "returned";
  if (r.status === to) return null;
  if (action === "submit" && !isEditable(r)) throw new RuleError(`Rev ${r.rev} is ${r.status.replace("_", " ")} and cannot be submitted.`);
  if (action !== "submit") {
    if (r.status !== "in_review") throw new RuleError(`Rev ${r.rev} is not in review.`);
    if (r.authorId === actor.id) throw new RuleError("You cannot approve or return a revision you authored.");
    if (action === "return" && (reason ?? "").trim().length < 5) throw new RuleError("A return needs a reason of at least 5 characters.");
  }
  return to;
}

/** Page-level comparison between two revisions. */
export type PageChange = "same" | "added" | "changed" | "removed";
export function diffPages(base: DocRevision | undefined, next: DocRevision): Array<DocPage & { change: PageChange; before?: string }> {
  const out: Array<DocPage & { change: PageChange; before?: string }> = next.pages.map((p) => {
    const old = base?.pages.find((q) => q.heading === p.heading);
    return { ...p, change: !base ? "same" : !old ? "added" : old.body !== p.body ? "changed" : "same", before: old?.body };
  });
  for (const q of base?.pages ?? []) if (!next.pages.some((p) => p.heading === q.heading)) out.push({ ...q, change: "removed", before: q.body });
  return out;
}

/* ---------- Survey import pipeline (P04) ---------- */
export type Phase = "uploading" | "validating" | "quarantined" | "processing" | "ready" | "published" | "failed" | "canceled";
export const PIPELINE: Array<{ phase: Phase; label: string }> = [
  { phase: "uploading", label: "Upload" },
  { phase: "validating", label: "File structure" },
  { phase: "quarantined", label: "Coordinate reference" },
  { phase: "processing", label: "Build overviews" },
  { phase: "ready", label: "Ready for review" },
  { phase: "published", label: "Published" },
];

/** Phase is derived from timestamps so a reload, retry or crash never double-processes a run. */
export function importPhase(r: ImportRun, now: number): { phase: Phase; note: string } {
  if (r.canceled) return { phase: "canceled", note: "Canceled. No dataset was created." };
  if (r.publishedAt) return { phase: "published", note: `Published ${r.publishedAt.slice(0, 10)}.` };
  if (!r.checksumOk) return { phase: "failed", note: "Checksum mismatch. Upload the file again." };
  const t = (now - Date.parse(r.createdAt)) / 1000;
  if (t < 3) return { phase: "uploading", note: "Receiving file." };
  if (t < 6) return { phase: "validating", note: "Checking file structure and metadata." };
  if (!r.crs || !r.crsReviewed) return { phase: "quarantined", note: "Coordinate reference system not found in the file. Review it before processing." };
  const since = (now - Date.parse(r.reviewedAt ?? r.createdAt)) / 1000 - (r.reviewedAt ? 0 : 6);
  if (r.failedDerivative) return { phase: "failed", note: "Overview build failed on tile 14/2823/6563. Source file is intact; retry is safe." };
  if (since < 6) return { phase: "processing", note: "Building overviews and checksums." };
  return { phase: "ready", note: "Derivatives complete. Review and publish." };
}
export const EPSG = /^EPSG:\d{4,5}$/;

/* ---------- Geodesy: Vincenty inverse on WGS 84 (P05 measurement) ---------- */
export function vincenty([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const a = 6378137, f = 1 / 298.257223563, b = (1 - f) * a;
  const rad = Math.PI / 180;
  const L = (lon2 - lon1) * rad;
  const U1 = Math.atan((1 - f) * Math.tan(lat1 * rad)), U2 = Math.atan((1 - f) * Math.tan(lat2 * rad));
  const sinU1 = Math.sin(U1), cosU1 = Math.cos(U1), sinU2 = Math.sin(U2), cosU2 = Math.cos(U2);
  let λ = L, prev = 0, iter = 0;
  let sinσ = 0, cosσ = 0, σ = 0, cos2α = 0, cos2σm = 0;
  do {
    const sinλ = Math.sin(λ), cosλ = Math.cos(λ);
    sinσ = Math.sqrt((cosU2 * sinλ) ** 2 + (cosU1 * sinU2 - sinU1 * cosU2 * cosλ) ** 2);
    if (sinσ === 0) return 0;
    cosσ = sinU1 * sinU2 + cosU1 * cosU2 * cosλ;
    σ = Math.atan2(sinσ, cosσ);
    const sinα = (cosU1 * cosU2 * sinλ) / sinσ;
    cos2α = 1 - sinα * sinα;
    cos2σm = cos2α ? cosσ - (2 * sinU1 * sinU2) / cos2α : 0;
    const C = (f / 16) * cos2α * (4 + f * (4 - 3 * cos2α));
    prev = λ;
    λ = L + (1 - C) * f * sinα * (σ + C * sinσ * (cos2σm + C * cosσ * (-1 + 2 * cos2σm * cos2σm)));
  } while (Math.abs(λ - prev) > 1e-12 && ++iter < 200);
  if (iter >= 200) throw new RuleError("Vincenty did not converge (near-antipodal points).");
  const u2 = (cos2α * (a * a - b * b)) / (b * b);
  const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
  const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const Δσ = B * sinσ * (cos2σm + (B / 4) * (cosσ * (-1 + 2 * cos2σm ** 2) - (B / 6) * cos2σm * (-3 + 4 * sinσ ** 2) * (-3 + 4 * cos2σm ** 2)));
  return b * A * (σ - Δσ);
}
export const validLonLat = ([lon, lat]: [number, number]) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90;

/* ---------- Report schedules (P10): wall-clock time in the schedule's IANA zone ---------- */
function tzOffsetMs(utc: number, timeZone: string) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(new Date(utc)).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d\d):(\d\d)/.exec(name);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60000 : 0;
}
/** Next run for "m h dom * *" crons. Handles DST by re-reading the offset at the candidate instant. */
export function nextRun(cron: string, timeZone: string, after: number): number {
  const [mi, h, dom] = cron.split(" ").map(Number);
  const local = new Date(after + tzOffsetMs(after, timeZone));
  for (let k = 0; k < 14; k++) {
    const y = local.getUTCFullYear(), mo = local.getUTCMonth() + k;
    const wall = Date.UTC(y, mo, dom, h, mi);
    let utc = wall - tzOffsetMs(wall, timeZone);
    utc = wall - tzOffsetMs(utc, timeZone);
    if (utc > after) return utc;
  }
  throw new RuleError("No run within 14 months.");
}

/* ---------- API keys (P12): secret shown once, only a hash is stored ---------- */
export const keyPrefix = (secret: string) => secret.slice(0, 8);
