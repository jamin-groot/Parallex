import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, Icon, KeyValueRow, KpiTile, Panel, StatusDot } from "@parallax/ui";
import { Denied, Field, Flash, Hidden, ModuleHeader, label, statusTone } from "./Module";
import { actionAdd, actionComplete, commentAdd, recordCreate, recordDecide, recordEdit } from "@/lib/actions";
import { isOverdue } from "@/lib/domain";
import { fleetOf } from "@/lib/fleet";
import { fmtDate, fmtTime, type PageCtx } from "@/lib/page";
import { one } from "@/lib/flash";
import type { RecordStatus } from "@/lib/types";

type Section = "maintenance" | "safety";
const STATUSES: Array<RecordStatus | "all"> = ["all", "draft", "submitted", "returned", "accepted", "closed"];
const NOW = () => new Date();

export function RecordList({ ctx, section, sp }: { ctx: PageCtx; section: Section; sp: Record<string, string | string[] | undefined> }) {
  const base = `/org/${ctx.org.slug}/${section}`;
  const status = (one(sp.status) ?? "all") as RecordStatus | "all";
  const all = ctx.db.records.filter((r) => (section === "safety" ? r.kind === "safety" : r.kind !== "safety"));
  const rows = all.filter((r) => status === "all" || r.status === status).sort((a, b) => a.due.localeCompare(b.due));
  const now = NOW();
  const overdue = all.filter((r) => isOverdue(r, now)).length;
  const openActions = all.flatMap((r) => r.actions).filter((a) => !a.done).length;
  const back = status === "all" ? base : `${base}?status=${status}`;
  const fleet = fleetOf(ctx.db, ctx.org.id).filter((a) => a.status !== "retired");
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon={section === "safety" ? "safety" : "maintenance"} title={section === "safety" ? "Safety" : "Maintenance"} back={back}
        sub={section === "safety" ? "Occurrence reports, assessments and corrective actions. Attachments are restricted to approvers." : "Inspection and service records. Submitted records are reviewed by someone other than the author."} />
      <Flash sp={sp} />
      <div className="kpis">
        <KpiTile label="Open records" value={all.filter((r) => r.status !== "closed").length} />
        <KpiTile label="Awaiting review" value={all.filter((r) => r.status === "submitted").length} />
        <KpiTile label="Overdue" value={<span className={overdue ? "tone-alert" : ""}>{overdue}</span>} />
        <KpiTile label="Open corrective actions" value={openActions} />
      </div>
      <div className="mod__grid mod__grid--side">
        <Panel title="Records" icon="logs">
          <nav className="px-seg px-seg--outline mod__tabs" aria-label="Filter by status">
            {STATUSES.map((s) => (
              <Link key={s} href={s === "all" ? base : `${base}?status=${s}`} className={`px-seg__item${s === status ? " is-on" : ""}`} aria-current={s === status ? "page" : undefined}>
                {label(s)} <span className="px-cell-muted">{s === "all" ? all.length : all.filter((r) => r.status === s).length}</span>
              </Link>
            ))}
          </nav>
          <table className="px-table">
            <caption className="px-sr-only">{section} records, {label(status)}</caption>
            <thead><tr><th scope="col">Record</th><th scope="col">Title</th><th scope="col">Aircraft</th>{section === "safety" && <th scope="col">Severity</th>}<th scope="col">Status</th><th scope="col">Due</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const late = isOverdue(r, now);
                return (
                  <tr key={r.id} className={`px-row${late ? " px-row--alert" : ""}`}>
                    <th scope="row"><Link className="px-row__btn mono" href={`${base}/${r.id}`}>{r.number}</Link></th>
                    <td>{r.title}</td>
                    <td>{r.assetId}</td>
                    {section === "safety" && <td><Chip tone={r.severity === "high" ? "alert" : r.severity === "medium" ? "caution" : "neutral"}>{r.severity}</Chip></td>}
                    <td><StatusDot tone={statusTone(r.status)} label={label(r.status)} /></td>
                    <td>{r.due}{late && <span className="tone-alert"> · overdue</span>}</td>
                    <td>{r.actions.filter((a) => !a.done).length}/{r.actions.length} open</td>
                  </tr>
                );
              })}
              {!rows.length && <tr className="px-row"><td colSpan={7}>No {label(status).toLowerCase()} records.</td></tr>}
            </tbody>
          </table>
        </Panel>
        <Panel title={section === "safety" ? "Report an occurrence" : "New record"} icon="doc">
          {ctx.can("create") ? (
            <form action={recordCreate} className="mod__form">
              <Hidden ctx={ctx} back={back} idem />
              {section === "safety" ? <input type="hidden" name="kind" value="safety" /> : (
                <Field label="Type" htmlFor="kind"><select id="kind" name="kind"><option value="inspection">Inspection</option><option value="service">Service</option></select></Field>
              )}
              <Field label="Title" htmlFor="title"><input id="title" name="title" required minLength={3} /></Field>
              <Field label="Aircraft" htmlFor="asset"><select id="asset" name="asset">{fleet.map((a) => <option key={a.id}>{a.assetId}</option>)}</select></Field>
              {section === "safety" && <Field label="Severity" htmlFor="severity"><select id="severity" name="severity"><option>low</option><option>medium</option><option>high</option></select></Field>}
              <Field label="Due" htmlFor="due"><input id="due" name="due" type="date" required /></Field>
              <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit">Create draft</button></div>
            </form>
          ) : <Denied why="Your role cannot create records." />}
        </Panel>
      </div>
    </div>
  );
}

export function RecordDetail({ ctx, section, id, sp }: { ctx: PageCtx; section: Section; id: string; sp: Record<string, string | string[] | undefined> }) {
  const r = ctx.db.records.find((x) => x.id === id && (section === "safety" ? x.kind === "safety" : x.kind !== "safety"));
  if (!r) notFound();
  const base = `/org/${ctx.org.slug}/${section}`;
  const back = `${base}/${r.id}`;
  const editable = (r.status === "draft" || r.status === "returned") && ctx.can("update");
  const self = r.authorId === ctx.user.id;
  const docs = ctx.db.docs;
  const comments = ctx.db.comments.filter((c) => c.target === r.id);
  const lastReturn = [...r.history].reverse().find((h) => h.to === "returned");
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon={section === "safety" ? "safety" : "maintenance"} title={`${r.number} · ${r.title}`} back={back}
        crumbs={[{ href: base, label: section === "safety" ? "Safety" : "Maintenance" }]}
        ask={{ record: r.id, asset: r.assetId }}
        sub={<><StatusDot tone={statusTone(r.status)} label={label(r.status)} /> · {r.kind} · aircraft <Link href={`/org/${ctx.org.slug}/aircraft/${r.assetId}/twin`}>{r.assetId}</Link> · due {r.due}{isOverdue(r, NOW()) && <span className="tone-alert"> (overdue)</span>}</>} />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--doc">
        <div className="mod__stack">
          <Panel title="Record" icon="doc">
            <dl className="px-kvlist">
              <KeyValueRow label="Author" value={ctx.nameOf(r.authorId)} />
              <KeyValueRow label="Created" value={fmtDate(r.createdAt)} />
              {r.severity && <KeyValueRow label="Severity" value={r.severity} tone={r.severity === "high" ? "alert" : undefined} />}
              <KeyValueRow label="Corrective actions" value={`${r.actions.filter((a) => a.done).length}/${r.actions.length} done`} />
            </dl>
          </Panel>
          {r.kind === "safety" && (
            <Panel title="Restricted attachments" icon="shield">
              {ctx.can("safety_restricted") ? (
                <ul className="mod__list">{(r.restrictedAttachments ?? []).map((f) => <li key={f}><Icon name="doc" size={14} /> {f}</li>)}{!r.restrictedAttachments?.length && <li className="px-cell-muted">None</li>}</ul>
              ) : (
                <Denied why={`${r.restrictedAttachments?.length ?? 0} attachment(s) withheld. Only approvers and owners can open safety attachments.`} />
              )}
            </Panel>
          )}
          <Panel title="History" icon="clock">
            <ol className="timeline">
              <li><span>{fmtTime(r.createdAt)}</span> Created by {ctx.nameOf(r.authorId)}</li>
              {r.history.map((h, i) => (
                <li key={i} className={h.to === "returned" ? "is-alert" : ""}><span>{fmtTime(h.at)}</span> {label(h.from)} → <strong>{label(h.to)}</strong> by {ctx.nameOf(h.by)}{h.reason && <em> “{h.reason}”</em>}</li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="mod__stack">
          <Panel title="Findings" icon="eye" glow={r.status === "returned" ? "alert" : undefined}>
            {r.status === "returned" && lastReturn?.reason && <p className="flash flash--error" role="note">Returned by {ctx.nameOf(lastReturn.by)}: {lastReturn.reason}</p>}
            {editable ? (
              <form action={recordEdit} className="mod__form">
                <Hidden ctx={ctx} back={back} id={r.id} />
                <Field label="Findings" htmlFor="findings"><textarea id="findings" name="findings" rows={5} defaultValue={r.findings} /></Field>
                <fieldset className="checks"><legend>Evidence documents</legend>
                  {docs.map((d) => <label key={d.id}><input type="checkbox" name="evidence" value={d.id} defaultChecked={r.evidenceDocIds.includes(d.id)} /> <span className="mono">{d.number}</span> {d.title}</label>)}
                </fieldset>
                <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Save findings</button></div>
              </form>
            ) : (
              <>
                <p className="findings">{r.findings || <span className="px-cell-muted">No findings recorded.</span>}</p>
                <p className="px-cell-muted">Evidence: {r.evidenceDocIds.length ? r.evidenceDocIds.map((id) => { const d = docs.find((x) => x.id === id); return d ? <Link key={id} className="mono" href={`/org/${ctx.org.slug}/engineering/${id}`}>{d.number} </Link> : null; }) : "none"}</p>
                {r.status !== "draft" && r.status !== "returned" && <p className="px-cell-muted mod__lock">Findings are locked while the record is {r.status}.</p>}
              </>
            )}
          </Panel>
          <Panel title="Corrective actions" icon="check">
            <ul className="actions">
              {r.actions.map((a) => (
                <li key={a.id} className={a.done ? "is-done" : ""}>
                  <div><StatusDot tone={a.done ? "success" : a.due < NOW().toISOString().slice(0, 10) ? "alert" : "neutral"} label={a.title} /><span className="px-cell-muted"> · {ctx.nameOf(a.assigneeId)} · due {a.due}</span></div>
                  {a.done ? <p className="px-cell-muted">Done {fmtDate(a.doneAt!)}: {a.evidence}</p> : ctx.can("update") && (
                    <form action={actionComplete} className="inline-form">
                      <Hidden ctx={ctx} back={back} id={r.id} extra={{ action: a.id }} />
                      <label className="px-sr-only" htmlFor={`ev-${a.id}`}>Evidence for {a.title}</label>
                      <input id={`ev-${a.id}`} name="evidence" placeholder="Evidence, for example part serial" required minLength={3} />
                      <button className="px-btn px-btn--secondary" type="submit">Mark done</button>
                    </form>
                  )}
                </li>
              ))}
              {!r.actions.length && <li className="px-cell-muted">No corrective actions.</li>}
            </ul>
            {r.status !== "closed" && ctx.can("create") && (
              <form action={actionAdd} className="mod__form mod__form--row">
                <Hidden ctx={ctx} back={back} id={r.id} idem />
                <Field label="New action" htmlFor="ca-title"><input id="ca-title" name="title" required minLength={3} /></Field>
                <Field label="Assignee" htmlFor="ca-who"><select id="ca-who" name="assignee">{ctx.db.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field>
                <Field label="Due" htmlFor="ca-due"><input id="ca-due" name="due" type="date" required /></Field>
                <button className="px-btn px-btn--secondary" type="submit">Add</button>
              </form>
            )}
          </Panel>
        </div>

        <div className="mod__stack">
          <Panel title="Workflow" icon="jobs">
            <ol className="flow" aria-label="Record lifecycle">
              {(["draft", "submitted", "accepted", "closed"] as const).map((s) => (
                <li key={s} className={r.status === s || (s === "draft" && r.status === "returned") ? "is-on" : ""}>{s === "draft" && r.status === "returned" ? "Returned" : label(s)}</li>
              ))}
            </ol>
            {(r.status === "draft" || r.status === "returned") && (ctx.can("submit") ? (
              <form action={recordDecide}><Hidden ctx={ctx} back={back} id={r.id} extra={{ decision: "submit" }} /><button className="px-btn px-btn--primary mod__wide" type="submit">Submit for review</button></form>
            ) : <Denied why="Your role cannot submit records." />)}
            {r.status === "submitted" && (!ctx.can("approve") ? <Denied why="Waiting for an approver." /> : self ? <Denied why="You authored this record; another approver must review it." /> : (
              <form action={recordDecide} className="mod__form">
                <Hidden ctx={ctx} back={back} id={r.id} />
                <Field label="Reason (required to return)" htmlFor="reason"><textarea id="reason" name="reason" rows={2} /></Field>
                <div className="mod__actions">
                  <button className="px-btn px-btn--primary" type="submit" name="decision" value="accept">Accept</button>
                  <button className="px-btn px-btn--danger" type="submit" name="decision" value="return">Return</button>
                </div>
              </form>
            ))}
            {r.status === "accepted" && (ctx.can("approve") ? (
              <form action={recordDecide}><Hidden ctx={ctx} back={back} id={r.id} extra={{ decision: "close" }} />
                <button className="px-btn px-btn--primary mod__wide" type="submit" aria-describedby={r.actions.some((a) => !a.done) ? "close-hint" : undefined}>Close record</button>
                {r.actions.some((a) => !a.done) && <small id="close-hint" className="px-cell-muted">Open corrective actions will block closing.</small>}
              </form>
            ) : <Denied why="An approver closes accepted records." />)}
            {r.status === "closed" && <p className="px-cell-muted">Closed records are permanent.</p>}
          </Panel>
          <Panel title="Comments" icon="logs">
            <ul className="comments">
              {comments.map((c) => <li key={c.id}><p><strong>{ctx.nameOf(c.authorId)}</strong> <span className="px-cell-muted">· {fmtDate(c.at)}</span></p><p>{c.body}</p></li>)}
              {!comments.length && <li className="px-cell-muted">No comments.</li>}
            </ul>
            <form action={commentAdd} className="mod__form">
              <Hidden ctx={ctx} back={back} idem extra={{ target: r.id }} />
              <Field label="Comment" htmlFor="body"><textarea id="body" name="body" rows={2} required /></Field>
              <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Post comment</button></div>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
