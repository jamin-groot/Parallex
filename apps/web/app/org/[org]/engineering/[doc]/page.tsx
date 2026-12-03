import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { Denied, Field, Flash, Hidden, ModuleHeader, label, statusTone } from "@/components/mod/Module";
import { commentAdd, commentResolve, docDecide, docNewDraft, docSaveDraft, docSubmit } from "@/lib/actions";
import { diffPages, isEditable } from "@/lib/domain";
import { fmtDate, fmtTime, pageCtx } from "@/lib/page";
import { one, type SearchParams } from "@/lib/flash";

export default async function DocumentPage({ params, searchParams }: { params: Promise<{ org: string; doc: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const { doc: docId } = await params;
  const sp = await searchParams;
  const d = ctx.db.docs.find((x) => x.id === docId);
  if (!d) notFound();
  const base = `/org/${ctx.org.slug}/engineering/${d.id}`;
  const rev = d.revisions.find((r) => r.id === one(sp.rev)) ?? d.revisions.find((r) => r.id === d.currentRevisionId) ?? d.revisions.at(-1)!;
  const back = `${base}?rev=${rev.id}`;
  const current = d.revisions.find((r) => r.id === d.currentRevisionId);
  const compareTo = rev.id === current?.id ? d.revisions.filter((r) => r.rev < rev.rev).at(-1) : current;
  const pages = diffPages(compareTo, rev);
  const editable = isEditable(rev) && ctx.can("update");
  const comments = ctx.db.comments.filter((c) => c.target === d.id);
  const hasOpen = d.revisions.some((r) => ["draft", "in_review", "returned"].includes(r.status));
  const selfAuthored = rev.authorId === ctx.user.id;

  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="doc" title={`${d.number} · ${d.title}`} back={back}
        crumbs={[{ href: `/org/${ctx.org.slug}/engineering`, label: "Engineering" }]}
        ask={{ doc: d.id, asset: d.assetIds[0] }}
        sub={<>{d.kind} · aircraft {d.assetIds.join(", ")} · {d.tags.map((t) => <Chip key={t} tone="neutral">{t}</Chip>)}</>}
        actions={!hasOpen && ctx.can("create") ? (
          <form action={docNewDraft}><Hidden ctx={ctx} back={back} id={d.id} /><button className="px-btn px-btn--primary" type="submit">New draft revision</button></form>
        ) : undefined}
      />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--doc">
        <Panel title="Revisions" icon="layers">
          <ol className="revlist" reversed>
            {[...d.revisions].reverse().map((r) => (
              <li key={r.id}>
                <Link href={`${base}?rev=${r.id}`} className={`revlist__item${r.id === rev.id ? " is-on" : ""}`} aria-current={r.id === rev.id ? "true" : undefined}>
                  <strong>Rev {r.rev}</strong>
                  <StatusDot tone={statusTone(r.status)} label={label(r.status)} />
                  <span className="px-cell-muted">{fmtDate(r.createdAt)} · {ctx.nameOf(r.authorId)}</span>
                  {r.id === d.currentRevisionId && <Chip tone="success">Current</Chip>}
                </Link>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title={`Rev ${rev.rev} · ${label(rev.status)}`} icon="doc" glow={rev.status === "returned" ? "alert" : undefined}>
          <p className="docmeta">
            {rev.note || <span className="px-cell-muted">No change note.</span>}
            {compareTo && <span className="px-cell-muted"> Compared with rev {compareTo.rev}.</span>}
            {rev.approvedAt && <span className="px-cell-muted"> Approved {fmtTime(rev.approvedAt)} by {ctx.nameOf(rev.approvedBy!)}.</span>}
          </p>
          {rev.returnReason && <p className="flash flash--error" role="note">Returned: {rev.returnReason}</p>}
          {editable ? (
            <form action={docSaveDraft} className="docedit">
              <Hidden ctx={ctx} back={back} id={d.id} extra={{ rev: rev.id }} />
              <Field label="Change note" htmlFor="note"><input id="note" name="note" defaultValue={rev.note} /></Field>
              {rev.pages.map((p) => {
                const ch = pages.find((x) => x.n === p.n && x.heading === p.heading)?.change ?? "same";
                return (
                  <fieldset key={p.n} className={`docpage docpage--${ch}`}>
                    <legend>Page {p.n}{ch !== "same" && <Chip tone={ch === "added" ? "success" : "alert"}>{ch}</Chip>}</legend>
                    <label className="px-sr-only" htmlFor={`h${p.n}`}>Heading for page {p.n}</label>
                    <input id={`h${p.n}`} name={`h${p.n}`} defaultValue={p.heading} />
                    <label className="px-sr-only" htmlFor={`b${p.n}`}>Text for page {p.n}</label>
                    <textarea id={`b${p.n}`} name={`b${p.n}`} defaultValue={p.body} rows={3} />
                  </fieldset>
                );
              })}
              <fieldset className="docpage">
                <legend>Add a page</legend>
                <label className="px-sr-only" htmlFor="newHeading">New page heading</label>
                <input id="newHeading" name="newHeading" placeholder="Heading, for example 7.2 Camera cable" />
                <label className="px-sr-only" htmlFor="newBody">New page text</label>
                <textarea id="newBody" name="newBody" rows={2} placeholder="Text" />
              </fieldset>
              <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Save draft</button></div>
            </form>
          ) : (
            <div className="docview">
              {pages.map((p) => (
                <article key={`${p.n}-${p.heading}`} className={`docpage docpage--${p.change}`}>
                  <h3>{p.heading}{p.change !== "same" && <Chip tone={p.change === "added" ? "success" : "alert"}>{p.change}</Chip>}</h3>
                  {p.change === "removed" ? <del>{p.body}</del> : <p>{p.body}</p>}
                  {p.change === "changed" && <p className="docpage__before"><span className="px-sr-only">Previous text: </span><del>{p.before}</del></p>}
                </article>
              ))}
              {!isEditable(rev) && <p className="px-cell-muted mod__lock">This revision is {label(rev.status).toLowerCase()} and read-only.</p>}
            </div>
          )}
        </Panel>

        <div className="mod__stack">
          <Panel title="Review" icon="check">
            {isEditable(rev) && (ctx.can("submit") ? (
              <form action={docSubmit}><Hidden ctx={ctx} back={back} id={d.id} extra={{ rev: rev.id }} /><button className="px-btn px-btn--primary mod__wide" type="submit">Submit rev {rev.rev} for review</button></form>
            ) : <Denied why="Your role cannot submit revisions." />)}
            {rev.status === "in_review" && (!ctx.can("approve") ? <Denied why="Waiting for an approver. Your role cannot approve." /> : selfAuthored ? <Denied why="You authored this revision, so someone else must approve it." /> : (
              <form action={docDecide} className="mod__form">
                <Hidden ctx={ctx} back={back} id={d.id} extra={{ rev: rev.id }} />
                <Field label="Reason (required to return)" htmlFor="reason"><textarea id="reason" name="reason" rows={2} /></Field>
                <div className="mod__actions">
                  <button className="px-btn px-btn--primary" type="submit" name="decision" value="approve">Approve</button>
                  <button className="px-btn px-btn--danger" type="submit" name="decision" value="return">Return</button>
                </div>
              </form>
            ))}
            {(rev.status === "approved" || rev.status === "superseded") && <p className="px-cell-muted">No review action. Approved revisions never change.</p>}
          </Panel>
          <Panel title={`Comments · ${comments.filter((c) => !c.resolved).length} open`} icon="logs">
            <ul className="comments">
              {comments.map((c) => (
                <li key={c.id} className={c.resolved ? "is-resolved" : ""}>
                  <p><strong>{ctx.nameOf(c.authorId)}</strong> <span className="px-cell-muted">· rev {d.revisions.find((r) => r.id === c.revisionId)?.rev ?? "?"} · {fmtDate(c.at)}</span></p>
                  <p>{c.body}</p>
                  {ctx.can("update") && (
                    <form action={commentResolve}><Hidden ctx={ctx} back={back} id={c.id} /><button className="linklike" type="submit">{c.resolved ? "Reopen" : "Resolve"}</button></form>
                  )}
                </li>
              ))}
            </ul>
            <form action={commentAdd} className="mod__form">
              <Hidden ctx={ctx} back={back} idem extra={{ target: d.id, rev: rev.id }} />
              <Field label={`Comment on rev ${rev.rev}`} htmlFor="body"><textarea id="body" name="body" rows={2} required /></Field>
              <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Post comment</button></div>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
