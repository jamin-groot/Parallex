/**
 * Aircraft registry rules (ADR 0007). Pure: no store, no fixtures, so tests import it directly.
 * The registry lives in the tenant store (`db.aircraft`), seeded from the fictional fixture fleet.
 */
import type { Aircraft, Db, LifecycleStatus, ModelRevision, Tone } from "./types";

export type { Aircraft, ModelRevision };
export const ASSET_ID = /^[A-Z]{2}-\d{4}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const EDITABLE_STATUS: LifecycleStatus[] = ["active", "inactive", "retired"];

export const fleetOf = (db: Pick<Db, "aircraft">, tenantId: string) => (db.aircraft ?? []).filter((a) => a.tenantId === tenantId);
export const findInFleet = (db: Pick<Db, "aircraft">, tenantId: string, assetId: string) => fleetOf(db, tenantId).find((a) => a.assetId === assetId);

/** Status shown everywhere, derived from lifecycle state and dates so it can't drift from them. */
export function statusFor(a: Pick<Aircraft, "status" | "nextInspection" | "certificateExpiry">, today: string): { statusLabel: string; tone: Tone } {
  if (a.status === "retired") return { statusLabel: "Retired", tone: "neutral" };
  if (a.certificateExpiry < today) return { statusLabel: "Certificate expired", tone: "alert" };
  if (a.nextInspection < today) return { statusLabel: "Inspection due", tone: "alert" };
  if (a.status === "inactive") return { statusLabel: "Out of service", tone: "caution" };
  if (a.status === "draft") return { statusLabel: "In review", tone: "info" };
  return { statusLabel: "In service", tone: "success" };
}

export interface AircraftInput { assetId: string; model: string; base: string; airframeHours: string; nextInspection: string; certificateExpiry: string }

/** Finds a model by id ("mr_px210_c") or by name ("PX-210 Kestrel Rev C", "PX-210 Rev C"), ignoring case and spacing. */
export function matchModel(models: ModelRevision[], q: string): ModelRevision | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");
  const n = norm(q);
  return models.find((m) => m.id === q || norm(`${m.family} ${m.revision}`) === n || norm(`${m.family.split(" ")[0]} ${m.revision}`) === n);
}

/** Validates a new aircraft. Returns the record or the first problem, in words a user can act on. */
export function newAircraft(input: AircraftInput, ctx: { tenantId: string; models: ModelRevision[]; taken: Set<string>; today: string; id: string }): Aircraft | string {
  const assetId = input.assetId.trim().toUpperCase();
  if (!ASSET_ID.test(assetId)) return `"${input.assetId}": use two letters, a hyphen and four digits, like PX-1030.`;
  if (ctx.taken.has(assetId)) return `${assetId} is already registered.`;
  const model = matchModel(ctx.models, input.model.trim());
  if (!model) return `${assetId}: unknown model "${input.model}". Use one of ${ctx.models.map((m) => `${m.family} ${m.revision}`).join(", ")}.`;
  const base = input.base.trim();
  if (base.length < 2 || base.length > 40) return `${assetId}: enter a base of 2–40 characters.`;
  const hours = Number(input.airframeHours);
  if (!Number.isFinite(hours) || hours < 0 || hours > 100000) return `${assetId}: airframe hours must be a number from 0 to 100000.`;
  if (!DATE.test(input.nextInspection)) return `${assetId}: enter the next inspection as YYYY-MM-DD.`;
  if (!DATE.test(input.certificateExpiry)) return `${assetId}: enter the certificate expiry as YYYY-MM-DD.`;
  const a: Aircraft = {
    id: ctx.id, assetId, modelRevisionId: model.id, tenantId: ctx.tenantId, status: "active", statusLabel: "", tone: "success",
    airframeHours: Math.round(hours * 10) / 10, base, nextInspection: input.nextInspection, certificateExpiry: input.certificateExpiry,
    recordCompleteness: 0, docCoverage: 0,
  };
  return { ...a, ...statusFor(a, ctx.today) };
}

export interface AircraftEdit { base: string; airframeHours: string; nextInspection: string; certificateExpiry: string; status: string }

/** Applies an edit. Airframe hours only go up, and a retired aircraft stays retired. */
export function editAircraft(a: Aircraft, e: AircraftEdit, today: string): Aircraft | string {
  if (a.status === "retired") return `${a.assetId} is retired; its registry entry is read-only.`;
  const base = e.base.trim();
  if (base.length < 2 || base.length > 40) return "Enter a base of 2–40 characters.";
  const hours = Number(e.airframeHours);
  if (!Number.isFinite(hours) || hours > 100000) return "Airframe hours must be a number.";
  if (hours < a.airframeHours) return `Airframe hours can't go down (currently ${a.airframeHours} h).`;
  if (!DATE.test(e.nextInspection) || !DATE.test(e.certificateExpiry)) return "Enter dates as YYYY-MM-DD.";
  if (!EDITABLE_STATUS.includes(e.status as LifecycleStatus)) return "Choose a status.";
  const next: Aircraft = { ...a, base, airframeHours: Math.round(hours * 10) / 10, nextInspection: e.nextInspection, certificateExpiry: e.certificateExpiry, status: e.status as LifecycleStatus };
  return { ...next, ...statusFor(next, today) };
}

export const CSV_HEADER = "asset_id,model,base,airframe_hours,next_inspection,certificate_expiry";

/**
 * Parses an import. All-or-nothing: any invalid row rejects the whole file, so a retry after fixing it is clean.
 * Rows for aircraft that are already registered are skipped, which also makes a repeated import harmless.
 */
export function parseFleetCsv(text: string, ctx: { tenantId: string; models: ModelRevision[]; taken: Set<string>; today: string; id: (i: number) => string }):
  { ok: true; add: Aircraft[]; skipped: string[] } | { ok: false; error: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines[0]?.toLowerCase().replace(/\s/g, "") === CSV_HEADER) lines.shift();
  if (!lines.length) return { ok: false, error: "Paste at least one row." };
  if (lines.length > 200) return { ok: false, error: "Import up to 200 aircraft at a time." };
  const taken = new Set(ctx.taken), add: Aircraft[] = [], skipped: string[] = [];
  for (const [i, line] of lines.entries()) {
    const cells = line.split(",").map((c) => c.trim());
    if (cells.length !== 6) return { ok: false, error: `Row ${i + 1}: expected 6 values (${CSV_HEADER}), found ${cells.length}.` };
    const [assetId, model, base, airframeHours, nextInspection, certificateExpiry] = cells as [string, string, string, string, string, string];
    const id = assetId.toUpperCase();
    if (ctx.taken.has(id)) { skipped.push(id); continue; }
    const r = newAircraft({ assetId, model, base, airframeHours, nextInspection, certificateExpiry }, { ...ctx, taken, id: ctx.id(i) });
    if (typeof r === "string") return { ok: false, error: `Row ${i + 1}: ${r}` };
    taken.add(r.assetId);
    add.push(r);
  }
  return { ok: true, add, skipped };
}
