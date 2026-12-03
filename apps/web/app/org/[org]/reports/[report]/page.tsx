import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { Denied, Flash, Hidden, ModuleHeader } from "@/components/mod/Module";
import { PrintButton } from "@/components/mod/PrintButton";
import { reportPublish, reportSaveDraft, scheduleToggle } from "@/lib/actions";
import { nextRun } from "@/lib/domain";
import { fmtDate, fmtTime, pageCtx } from "@/lib/page";
import { one, type SearchParams } from "@/lib/flash";

export default async function ReportPage({ params, searchParams }: { params: Promise<{ org: string; report: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const { report } = await params;
  const r = ctx.db.reports.find((x) => x.id === report);
  if (!r) notFound();
  const base = `/org/${ctx.org.slug}/reports/${r.id}`;
  const edN = Number(one(sp.edition));
  const edition = r.editions.find((e) => e.n === edN);
  const back = edition ? `${base}?edition=${edition.n}` : base;
  const last = r.editions.at(-1);
  const changed = (id: string, heading: string, body: string) => {
    const prev = last?.sections.find((s) => s.id === id);
    return !prev ? "new" : prev.heading !== heading || prev.body !== body ? "changed" : null;
  };
  const pinLabel = (ref: string) => {
    const [id] = ref.split("@");
    const rec = ctx.db.records.find((x) => x.id === id);
    if (rec) return { label: rec.number, href: `/org/${ctx.org.slug}/${rec.kind === "safety" ? "safety" : "maintenance"}/${rec.id}`, now: rec.status };
    const doc = ctx.db.docs.find((x) => x.id === id);
    if (doc) return { label: doc.number, href: `/org/${ctx.org.slug}/engineering/${doc.id}`, now: `current rev ${doc.revisions.find((v) => v.id === doc.currentRevisionId)?.rev ?? "—"}` };
    return { label: ref, href: undefined, now: "unavailable" };
  };

  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="logs" title={r.title} back={back} crumbs={[{ href: `/org/${ctx.org.slug}/reports`, label: "Reports" }]} ask={{ report: r.id }}
        sub={`${r.template} · ${r.editions.length} published edition${r.editions.length === 1 ? "" : "s"}`} actions={<PrintButton />} />
      <Flash sp={sp} />
      <nav className="px-seg px-seg--outline mod__tabs" aria-label="Draft and editions">
        <Link href={base} className={`px-seg__item${!edition ? " is-on" : ""}`} aria-current={!edition ? "page" : undefined}>Draft</Link>
        {[...r.editions].reverse().map((e) => (
          <Link key={e.id} href={`${base}?edition=${e.n}`} className={`px-seg__item${edition?.n === e.n ? " is-on" : ""}`} aria-current={edition?.n === e.n ? "page" : undefined}>Edition {e.n}</Link>
        ))}
      </nav>
      <div className="mod__grid mod__grid--side">
        <Panel title={edition ? `Edition ${edition.n} · published ${fmtDate(edition.publishedAt)}` : "Working draft"} icon="doc" className="report">
          {edition ? (
            <article className="report__body">
              <p className="px-cell-muted">Published {fmtTime(edition.publishedAt)} by {ctx.nameOf(edition.publishedBy)}. This edition is frozen; later source changes do not alter it.</p>
              {edition.sections.map((s) => <section key={s.id}><h2>{s.heading}</h2><p>{s.body}</p></section>)}
              <h2>Sources as published</h2>
              <ul className="mod__list">{edition.pins.map((p) => <li key={p.ref}><span className="mono">{p.label}</span> <span className="px-cell-muted">{p.revision}</span></li>)}</ul>
            </article>
          ) : ctx.can("update") ? (
            <form action={reportSaveDraft} className="mod__form report__body">
              <Hidden ctx={ctx} back={back} id={r.id} />
              {r.draft.map((s) => {
                const c = changed(s.id, s.heading, s.body);
                return (
                  <fieldset key={s.id} className={`docpage${c ? " docpage--changed" : ""}`}>
                    <legend>Section {c && <Chip tone="alert">{c} since edition {last?.n}</Chip>}</legend>
                    <label className="px-sr-only" htmlFor={`h_${s.id}`}>Section heading</label>
                    <input id={`h_${s.id}`} name={`h_${s.id}`} defaultValue={s.heading} />
                    <label className="px-sr-only" htmlFor={`b_${s.id}`}>Section text</label>
                    <textarea id={`b_${s.id}`} name={`b_${s.id}`} defaultValue={s.body} rows={3} />
                    <small className="px-cell-muted">Sources: {s.sourcePins.map((ref) => pinLabel(ref).label).join(", ")}</small>
                  </fieldset>
                );
              })}
              <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Save draft</button></div>
            </form>
          ) : (
            <article className="report__body">{r.draft.map((s) => <section key={s.id}><h2>{s.heading}</h2><p>{s.body}</p></section>)}</article>
          )}
        </Panel>
        <div className="mod__stack">
          {!edition && (
            <Panel title="Publish" icon="check">
              <ul className="mod__list">
                {[...new Set(r.draft.flatMap((s) => s.sourcePins))].map((ref) => {
                  const p = pinLabel(ref);
                  return <li key={ref}>{p.href ? <Link className="mono" href={p.href}>{p.label}</Link> : <span className="mono">{p.label}</span>} <span className="px-cell-muted">· now {p.now}</span></li>;
                })}
              </ul>
              {ctx.can("publish") ? (
                <form action={reportPublish}><Hidden ctx={ctx} back={back} id={r.id} idem /><button className="px-btn px-btn--primary mod__wide" type="submit">Publish edition {(last?.n ?? 0) + 1}</button></form>
              ) : <Denied why="Your role cannot publish reports." />}
            </Panel>
          )}
          <Panel title="Schedules" icon="calendar">
            {r.schedules.map((s) => (
              <div key={s.id} className="sched">
                <p><strong>{s.label}</strong> <span className="px-cell-muted">({s.timezone})</span></p>
                <p className="px-cell-muted">Recipients: {s.recipients.map(ctx.nameOf).join(", ")}</p>
                <p>{s.active ? <>Next: <time>{fmtTime(new Date(nextRun(s.cron, s.timezone, ctx.now)).toISOString())}</time></> : <StatusDot tone="neutral" label="Paused" />}</p>
                {ctx.can("publish") && (
                  <form action={scheduleToggle}><Hidden ctx={ctx} back={back} id={r.id} extra={{ schedule: s.id, active: s.active ? "0" : "1" }} /><button className="px-btn px-btn--secondary" type="submit">{s.active ? "Pause" : "Resume"}</button></form>
                )}
              </div>
            ))}
          </Panel>
          <Panel title="Deliveries" icon="logs">
            <ul className="mod__list">
              {r.deliveries.map((d) => (
                <li key={d.id}>
                  <StatusDot tone={d.status === "delivered" ? "success" : "alert"} label={`${ctx.nameOf(d.recipient)} · ${d.status}`} />
                  <span className="px-cell-muted">{fmtTime(d.intendedUtc)}{d.reason ? ` · ${d.reason}` : ""}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
