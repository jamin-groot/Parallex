import { aircraftFor } from "@parallax/fixtures";
import { isOverdue } from "./domain";
import type { Db } from "./types";

/** Analytics are computed from the tenant-scoped store at request time (P09); nothing is cached across tenants. */
export function computeMetrics(db: Db, tenantId: string, now = new Date()) {
  const fleet = aircraftFor(tenantId);
  const recs = db.records;
  const byStatus = (["draft", "submitted", "returned", "accepted", "closed"] as const).map((s) => ({ status: s, n: recs.filter((r) => r.status === s).length }));
  const perAircraft = fleet.map((a) => {
    const rs = recs.filter((r) => r.assetId === a.assetId);
    const closed = rs.filter((r) => r.status === "closed" || r.status === "accepted").length;
    return { assetId: a.assetId, total: rs.length, closed, overdue: rs.filter((r) => isOverdue(r, now)).length, completeness: rs.length ? Math.round((closed / rs.length) * 100) : 100 };
  });
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now.getTime() - (7 - i) * 7 * 864e5;
    const start = end - 7 * 864e5;
    return { label: new Date(end).toISOString().slice(5, 10), n: db.audit.filter((e) => { const t = Date.parse(e.at); return t > start && t <= end; }).length };
  });
  const docsInReview = db.docs.flatMap((d) => d.revisions).filter((r) => r.status === "in_review").length;
  const openActions = recs.flatMap((r) => r.actions).filter((a) => !a.done);
  const lateActions = openActions.filter((a) => a.due < now.toISOString().slice(0, 10));
  const reviewTimes = recs.flatMap((r) => {
    const sub = r.history.find((h) => h.to === "submitted"), dec = r.history.find((h) => h.to === "accepted" || h.to === "returned");
    return sub && dec ? [(Date.parse(dec.at) - Date.parse(sub.at)) / 864e5] : [];
  });
  return {
    computedAt: now.toISOString(),
    byStatus, perAircraft, weeks, docsInReview, openActions: openActions.length, lateActions: lateActions.length,
    overdue: recs.filter((r) => isOverdue(r, now)).length,
    meanReviewDays: reviewTimes.length ? reviewTimes.reduce((a, b) => a + b, 0) / reviewTimes.length : null,
    datasets: db.datasets.filter((d) => d.status === "published").length,
    measurements: db.measurements.length,
    denied: db.audit.filter((e) => e.result === "denied").length,
  };
}
