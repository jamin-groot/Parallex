import Link from "next/link";
import { AreaLineChart, KpiTile, Panel, SparkBars, StatusList, StripedBarChart } from "@parallax/ui";
import { Flash, ModuleHeader, label } from "@/components/mod/Module";
import { computeMetrics } from "@/lib/metrics";
import { fmtTime, pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Analytics({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const back = `/org/${ctx.org.slug}/analytics`;
  const m = computeMetrics(ctx.db, ctx.org.id);
  const maxWeek = Math.max(4, ...m.weeks.map((w) => w.n));
  const step = Math.ceil(maxWeek / 4);
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="analytics" title="Analytics" back={back}
        sub={<>Computed from records, documents and surveys at <time dateTime={m.computedAt}>{fmtTime(m.computedAt)}</time>. Every chart has a table alternative.</>}
        actions={ctx.can("export") ? <a className="px-btn px-btn--secondary" href={`${back}/export`} download>Export CSV</a> : undefined} />
      <Flash sp={sp} />
      <div className="kpis">
        <KpiTile label="Overdue records" value={<span className={m.overdue ? "tone-alert" : ""}>{m.overdue}</span>} href={`/org/${ctx.org.slug}/maintenance`} />
        <KpiTile label="Open corrective actions" value={m.openActions} chart={<SparkBars data={[m.openActions - m.lateActions || 0.1, m.lateActions || 0.1]} alertTail={1} width={60} label={`${m.lateActions} of ${m.openActions} past due`} />} />
        <KpiTile label="Revisions in review" value={m.docsInReview} href={`/org/${ctx.org.slug}/engineering`} />
        <KpiTile label="Mean review time" value={m.meanReviewDays === null ? "—" : `${m.meanReviewDays.toFixed(1)} d`} />
        <KpiTile label="Published datasets" value={m.datasets} href={`/org/${ctx.org.slug}/surveys`} />
        <KpiTile label="Refused actions" value={m.denied} href={`/org/${ctx.org.slug}/admin?tab=audit`} />
      </div>
      <div className="mod__grid mod__grid--3">
        <Panel title="Record completion by aircraft" icon="fleet">
          <StripedBarChart data={m.perAircraft.map((a) => ({ label: a.assetId, value: a.completeness }))} yLabel="Accepted or closed" caption="Share of each aircraft's records that are accepted or closed" />
        </Panel>
        <Panel title="Records by status" icon="logs">
          <StatusList items={m.byStatus.map((s) => ({ id: s.status, label: label(s.status), status: String(s.n), tone: s.status === "returned" && s.n ? "alert" : s.status === "closed" || s.status === "accepted" ? "success" : "neutral" }))} />
        </Panel>
        <Panel title="Audited activity per week" icon="clock">
          <AreaLineChart data={m.weeks.map((w) => w.n)} xLabels={m.weeks.map((w) => w.label)} yTicks={[0, step, step * 2, step * 3, step * 4]} yLabel="Events" caption="Audited events per week, last 8 weeks (week ending)" />
        </Panel>
      </div>
      <Panel title="Aircraft readiness" icon="fleet">
        <table className="px-table">
          <caption className="px-sr-only">Records per aircraft</caption>
          <thead><tr><th scope="col">Aircraft</th><th scope="col">Records</th><th scope="col">Accepted or closed</th><th scope="col">Overdue</th><th scope="col">Completion</th></tr></thead>
          <tbody>
            {m.perAircraft.map((a) => (
              <tr key={a.assetId} className={`px-row${a.overdue ? " px-row--alert" : ""}`}>
                <th scope="row"><Link className="px-row__btn" href={`/org/${ctx.org.slug}/aircraft/${a.assetId}/twin`}>{a.assetId}</Link></th>
                <td>{a.total}</td><td>{a.closed}</td><td>{a.overdue}</td><td>{a.completeness}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
