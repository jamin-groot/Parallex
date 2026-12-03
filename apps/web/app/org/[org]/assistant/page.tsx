import Link from "next/link";
import { Chip, Icon, Panel } from "@parallax/ui";
import { Denied, Flash, Hidden, ModuleHeader } from "@/components/mod/Module";
import { assistantAsk, assistantToReport } from "@/lib/actions";
import { MODEL, modelConfigured } from "@/lib/assistant";
import { cleanScope, fleetFacts, scopeQuery } from "@/lib/assistantScope";
import { buildCorpus, visibleAnswer } from "@/lib/evidence";
import { fmtTime, pageCtx, type PageCtx } from "@/lib/page";
import { one, type SearchParams } from "@/lib/flash";
import type { AnswerState, AssistantScope, SavedAnswer } from "@/lib/types";

const STATE: Record<AnswerState, { label: string; tone: "success" | "alert" | "neutral" | "info" }> = {
  answered: { label: "Answered from approved sources", tone: "success" },
  conflict: { label: "Sources disagree", tone: "alert" },
  insufficient: { label: "No supporting evidence", tone: "neutral" },
  clarify: { label: "Needs clarification", tone: "info" },
};
const EXAMPLES = [
  "How often should the battery module be inspected?",
  "What torque do the propeller hub bolts need?",
  "When is the next inspection due?",
  "What is the pitot heater element rated for?",
  "What did the hard landing assessment find?",
  "What is the landing gear tire pressure?",
];

function ScopeFields({ scope }: { scope: AssistantScope }) {
  return <>{Object.entries(scope).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}</>;
}

function AnswerText({ text }: { text: string }) {
  return (
    <div className="answer__text">
      {text.split("\n").map((line, i) => (
        <p key={i}>
          {line.split(/(\[\d+\])/).map((part, j) => {
            const m = /^\[(\d+)\]$/.exec(part);
            return m ? <a key={j} href={`#cite-${m[1]}`} className="answer__ref" aria-label={`Source ${m[1]}`}>{m[1]}</a> : part;
          })}
        </p>
      ))}
    </div>
  );
}

function AnswerCard({ a, ctx, back }: { a: SavedAnswer; ctx: PageCtx; back: string }) {
  const st = STATE[a.state];
  const canDraft = (a.state === "answered" || a.state === "conflict") && a.citations.length > 0 && ctx.can("update");
  return (
    <article className={`answer answer--${a.state}`} aria-labelledby="answer-q">
      <header className="answer__head">
        <h2 id="answer-q">{a.question}</h2>
        <Chip tone={st.tone}>{st.label}</Chip>
      </header>
      <p className="px-cell-muted answer__meta">
        {fmtTime(a.at)} · {a.engine === "extractive" ? "Quoted sources (no model)" : `Written by ${a.engine}`} · {a.citations.length} citation{a.citations.length === 1 ? "" : "s"}
      </p>
      <AnswerText text={a.text} />
      {a.notes.length > 0 && (
        <ul className="answer__notes" aria-label="Uncertainty and source notes">
          {a.notes.map((n) => <li key={n}><Icon name="warning" size={14} />{n}</li>)}
        </ul>
      )}
      {a.clarify && (
        <div className="answer__clarify">
          {a.clarify.map((o) => (
            <form key={o.label} action={assistantAsk}>
              <Hidden ctx={ctx} back={back} idem extra={{ q: a.question }} />
              <ScopeFields scope={o.scope} />
              <button className="px-btn px-btn--secondary" type="submit">{o.label}</button>
            </form>
          ))}
        </div>
      )}
      {a.citations.length > 0 && (
        <ol className="cites" aria-label="Sources">
          {a.citations.map((c) => (
            <li key={c.n} id={`cite-${c.n}`}>
              <span className="cites__n">{c.n}</span>
              <div>
                <p className="cites__title">{c.href ? <Link href={c.href}>{c.title}</Link> : c.title}</p>
                <blockquote>{c.quote}</blockquote>
                <p className="px-cell-muted mono cites__src">{c.source}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {canDraft && ctx.db.reports.length > 0 && (
        <form action={assistantToReport} className="inline-form answer__draft">
          <Hidden ctx={ctx} back={back} extra={{ answer: a.id }} />
          <label htmlFor="report">Add to report draft</label>
          <select id="report" name="report" style={{ width: "auto" }}>{ctx.db.reports.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
          <button className="px-btn px-btn--secondary" type="submit">{a.draftedTo ? "Added · add again" : "Add as draft section"}</button>
        </form>
      )}
    </article>
  );
}

export default async function Assistant({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const raw = Object.fromEntries(["asset", "component", "project", "report", "doc", "record"].map((k) => [k, one(sp[k])]));
  const { scope, chips } = cleanScope(raw, ctx.db, ctx.org.id);
  const qs = scopeQuery(scope);
  const base = `/org/${ctx.org.slug}/assistant`;
  const back = qs ? `${base}?${qs}` : base;
  const corpus = buildCorpus(ctx.db, ctx.user, fleetFacts(ctx.db, ctx.org.id), ctx.org.slug);
  const shown = ctx.db.answers?.map((a) => visibleAnswer(a, ctx.user, corpus)) ?? [];
  const current = shown.find((a) => a.id === one(sp.a));
  const keyed = modelConfigured();
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="sparkle" title="Assistant" back={back}
        sub="Answers only from approved sources you can open, with a citation for each claim. It cannot change records; anything it drafts goes to a person for review." />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--assist">
        <div className="mod__stack">
          <Panel title="Ask" icon="sparkle">
            <div className="scope" aria-label="Answer scope">
              <span className="px-label">Scope</span>
              {chips.length ? chips.map((c, i) => <Chip key={c} tone="info">{c}{i === chips.length - 1 && <Link href={base} className="scope__clear" aria-label="Clear scope">×</Link>}</Chip>) : <Chip tone="neutral">Whole organization</Chip>}
            </div>
            {ctx.can("read") ? (
              <form action={assistantAsk} className="mod__form">
                <Hidden ctx={ctx} back={back} idem />
                <ScopeFields scope={scope} />
                <label htmlFor="q" className="px-sr-only">Question</label>
                <textarea id="q" name="q" rows={4} required minLength={3} maxLength={600} defaultValue={one(sp.q) ?? ""} placeholder="Ask about manuals, bulletins, records, datasets or reports" />
                <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit">Ask</button></div>
              </form>
            ) : <Denied why="Your membership cannot read records." />}
            <p className="engine">
              <Icon name={keyed ? "sparkle" : "doc"} size={14} />
              <span>{keyed ? <>Answers are written by {MODEL} and cited against the sources shown.</> : <>No model key is configured, so answers quote sources directly. Set <code>ANTHROPIC_API_KEY</code> on the server to have {MODEL} write them.</>}</span>
            </p>
            <p className="px-cell-muted">Searching {corpus.filter((p) => p.live).length} approved passages available to {ctx.user.name}.</p>
          </Panel>
          <Panel title="Try" icon="search">
            <ul className="mod__list examples">
              {EXAMPLES.map((e) => <li key={e}><Link href={`${base}?${qs ? `${qs}&` : ""}q=${encodeURIComponent(e)}`}>{e}</Link></li>)}
            </ul>
          </Panel>
        </div>
        <div className="mod__stack">
          {current ? ("withheld" in current ? (
            <Panel title="Answer withheld" icon="shield"><p>This answer relied on a source you can no longer access, so it is not shown. Ask again to get an answer from what you can see now.</p></Panel>
          ) : <Panel title="Answer" icon="sparkle"><AnswerCard a={current} ctx={ctx} back={`${base}?${qs ? `${qs}&` : ""}a=${current.id}`} /></Panel>) : (
            <Panel title="Answer" icon="sparkle"><p className="px-cell-muted">Ask a question to see a cited answer here.</p></Panel>
          )}
          <Panel title={`Your recent questions · ${shown.length}`} icon="clock">
            <ul className="mod__list">
              {shown.slice(0, 12).map((a) => (
                <li key={a.id}>
                  {"withheld" in a ? <span className="px-cell-muted">Withheld: a cited source is no longer available to you · {fmtTime(a.at)}</span> : (
                    <>
                      <Link href={`${base}?${scopeQuery(a.scope) ? `${scopeQuery(a.scope)}&` : ""}a=${a.id}`}>{a.question}</Link>
                      <span className="px-cell-muted">{STATE[a.state].label} · {fmtTime(a.at)}</span>
                    </>
                  )}
                </li>
              ))}
              {!shown.length && <li className="px-cell-muted">No questions yet. Saved answers are visible only to you.</li>}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
