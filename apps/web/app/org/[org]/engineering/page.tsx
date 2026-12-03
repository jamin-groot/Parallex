import Link from "next/link";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { Flash, ModuleHeader, label, statusTone } from "@/components/mod/Module";
import { pageCtx, fmtDate } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Engineering({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const back = `/org/${ctx.org.slug}/engineering`;
  const q = String(sp.q ?? "").toLowerCase();
  const docs = ctx.db.docs.filter((d) => !q || `${d.number} ${d.title} ${d.tags.join(" ")} ${d.assetIds.join(" ")}`.toLowerCase().includes(q));
  const inReview = ctx.db.docs.flatMap((d) => d.revisions.filter((r) => r.status === "in_review").map((r) => ({ d, r })));
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="doc" title="Engineering" back={back} sub="Revision-controlled manuals, reports and catalogs. Approved revisions are immutable; changes go through a new draft." />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--side">
        <Panel title="Documents" icon="doc" action={
          <form role="search" className="mod__search" action={back}>
            <label htmlFor="q" className="px-sr-only">Filter documents</label>
            <input id="q" name="q" defaultValue={q} placeholder="Filter by number, title, aircraft" />
          </form>
        }>
          <table className="px-table">
            <caption className="px-sr-only">Engineering documents</caption>
            <thead><tr><th scope="col">Number</th><th scope="col">Title</th><th scope="col">Current</th><th scope="col">Latest</th><th scope="col">Aircraft</th><th scope="col">Open comments</th></tr></thead>
            <tbody>
              {docs.map((d) => {
                const cur = d.revisions.find((r) => r.id === d.currentRevisionId);
                const latest = d.revisions.at(-1)!;
                const open = ctx.db.comments.filter((c) => c.target === d.id && !c.resolved).length;
                return (
                  <tr key={d.id} className="px-row">
                    <th scope="row"><Link className="px-row__btn mono" href={`${back}/${d.id}`}>{d.number}</Link></th>
                    <td>{d.title}<span className="px-cell-muted"> · {d.kind}</span></td>
                    <td>{cur ? `Rev ${cur.rev}` : <span className="px-cell-muted">None approved</span>}</td>
                    <td><StatusDot tone={statusTone(latest.status)} label={`Rev ${latest.rev} ${label(latest.status).toLowerCase()}`} /></td>
                    <td>{d.assetIds.join(", ")}</td>
                    <td>{open ? <Chip tone="alert">{open} open</Chip> : <span className="px-cell-muted">—</span>}</td>
                  </tr>
                );
              })}
              {!docs.length && <tr className="px-row"><td colSpan={6}>No documents match “{q}”.</td></tr>}
            </tbody>
          </table>
        </Panel>
        <Panel title="Waiting for review" icon="clock">
          {inReview.length ? (
            <ul className="mod__list">
              {inReview.map(({ d, r }) => (
                <li key={r.id}>
                  <Link href={`${back}/${d.id}?rev=${r.id}`}><span className="mono">{d.number}</span> rev {r.rev}</Link>
                  <span className="px-cell-muted">by {ctx.nameOf(r.authorId)} · {fmtDate(r.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="px-cell-muted">Nothing is waiting for review.</p>}
        </Panel>
      </div>
    </div>
  );
}
