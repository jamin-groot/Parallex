import Link from "next/link";
import { Chip, Panel } from "@parallax/ui";
import { Flash, ModuleHeader } from "@/components/mod/Module";
import { nextRun } from "@/lib/domain";
import { fmtDate, fmtTime, pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Reports({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const back = `/org/${ctx.org.slug}/reports`;
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="logs" title="Reports" back={back} sub="Drafts change freely. Published editions are frozen snapshots with their sources pinned." />
      <Flash sp={sp} />
      <Panel title="Reports" icon="logs">
        <table className="px-table">
          <caption className="px-sr-only">Reports</caption>
          <thead><tr><th scope="col">Report</th><th scope="col">Template</th><th scope="col">Latest edition</th><th scope="col">Schedule</th><th scope="col">Next delivery</th></tr></thead>
          <tbody>
            {ctx.db.reports.map((r) => {
              const ed = r.editions.at(-1);
              const s = r.schedules.find((x) => x.active);
              return (
                <tr key={r.id} className="px-row">
                  <th scope="row"><Link className="px-row__btn" href={`${back}/${r.id}`}>{r.title}</Link></th>
                  <td className="px-cell-muted">{r.template}</td>
                  <td>{ed ? `Edition ${ed.n} · ${fmtDate(ed.publishedAt)}` : "Not published"}</td>
                  <td>{s ? <Chip tone="success">{s.label}</Chip> : <Chip tone="neutral">Paused</Chip>}</td>
                  <td>{s ? fmtTime(new Date(nextRun(s.cron, s.timezone, ctx.now)).toISOString()) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
