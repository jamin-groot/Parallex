import { modelFor, px210Components } from "@parallax/fixtures";
import { fleetOf } from "./fleet";
import type { AircraftFact } from "./evidence";
import type { AssistantScope, Db } from "./types";

export const fleetFacts = (db: Pick<Db, "aircraft">, tenantId: string): AircraftFact[] =>
  fleetOf(db, tenantId).map((a) => ({ assetId: a.assetId, statusLabel: a.statusLabel, airframeHours: a.airframeHours, base: a.base, nextInspection: a.nextInspection, certificateExpiry: a.certificateExpiry, model: modelFor(a)?.family }));

const flatComponents = px210Components.flatMap((c) => [c, ...(c.children ?? [])]);

/** Keeps only scope values that exist in this tenant, and labels them for display and for the model. */
export function cleanScope(raw: Record<string, string | undefined>, db: Db, tenantId: string): { scope: AssistantScope; label: string; chips: string[] } {
  const scope: AssistantScope = {};
  const chips: string[] = [];
  const asset = fleetOf(db, tenantId).find((a) => a.assetId === raw.asset);
  if (asset) { scope.asset = asset.assetId; chips.push(`Aircraft ${asset.assetId}`); }
  const comp = flatComponents.find((c) => c.id === raw.component);
  if (comp && asset) { scope.component = comp.id; chips.push(`Component ${comp.name}`); }
  const proj = db.projects.find((p) => p.id === raw.project && p.tenantId === tenantId);
  if (proj) { scope.project = proj.id; chips.push(`Project ${proj.code}`); }
  const rpt = db.reports.find((r) => r.id === raw.report && r.tenantId === tenantId);
  if (rpt) { scope.report = rpt.id; chips.push(`Report ${rpt.title}`); }
  const doc = db.docs.find((d) => d.id === raw.doc && d.tenantId === tenantId);
  if (doc) { scope.doc = doc.id; chips.push(`Document ${doc.number}`); }
  const rec = db.records.find((r) => r.id === raw.record && r.tenantId === tenantId);
  if (rec) { scope.record = rec.id; chips.push(`Record ${rec.number}`); }
  return { scope, label: chips.join(", "), chips };
}

export const scopeQuery = (s: AssistantScope) => new URLSearchParams(Object.entries(s).filter(([, v]) => v) as [string, string][]).toString();
