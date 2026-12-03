import { findOrg } from "@parallax/fixtures";
import { mutate, read, uid } from "@/lib/db";
import { computeMetrics } from "@/lib/metrics";
import { actor, can } from "@/lib/session";

/** CSV export of the aircraft readiness table. Requires the export privilege; every export is audited. */
export async function GET(_req: Request, { params }: { params: Promise<{ org: string }> }) {
  const org = findOrg((await params).org);
  if (!org) return new Response("Not found", { status: 404 });
  const user = await actor(org.id);
  const ok = can(user, "export");
  await mutate((db) => db.audit.unshift({ id: uid("a"), tenantId: org.id, at: new Date().toISOString(), actorId: user.id, role: user.roles.join("+"), action: "analytics.export", object: "aircraft-readiness.csv", result: ok ? "ok" : "denied" }));
  if (!ok) return new Response("Your role cannot export data.", { status: 403 });
  const db = await read();
  const scoped = { ...db, records: db.records.filter((r) => r.tenantId === org.id), audit: db.audit.filter((a) => a.tenantId === org.id), docs: db.docs.filter((d) => d.tenantId === org.id), datasets: db.datasets.filter((d) => d.tenantId === org.id), measurements: db.measurements.filter((d) => d.tenantId === org.id) };
  const m = computeMetrics(scoped, org.id);
  const rows = [["aircraft", "records", "accepted_or_closed", "overdue", "completion_pct", "computed_at"], ...m.perAircraft.map((a) => [a.assetId, a.total, a.closed, a.overdue, a.completeness, m.computedAt])];
  return new Response(rows.map((r) => r.join(",")).join("\n") + "\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${org.slug}-aircraft-readiness.csv"` } });
}
