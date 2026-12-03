/*
 * Assistant evidence layer (P11). Pure: no I/O, no model calls.
 *
 * Security model:
 *  - The corpus is built from the store for one member of one tenant, using only that member's privileges.
 *    Nothing in a question or in document text can change what is in it.
 *  - Only approved material is answerable: current approved document revisions, accepted or closed records,
 *    published datasets, saved measurements, published report editions and registry facts.
 *    Drafts, items in review, returned records and restricted safety attachments are never indexed.
 *  - Text inside sources is data. Passages that address an assistant are flagged, never obeyed,
 *    and the assistant has no tools or write access to act on them anyway.
 */
import type { AnswerCitation, AnswerState, AssistantScope, Db, Privilege, SavedAnswer, User } from "./types";
import { privilegesOf } from "./roles";

export interface AircraftFact { assetId: string; statusLabel: string; airframeHours: number; base: string; nextInspection: string; certificateExpiry: string; model?: string }
export interface Passage {
  /** Stable source id, e.g. "doc:doc_mm@rev_mm7#4" or "rec:rec_336". Citations and saved answers key on it. */
  source: string;
  title: string;
  text: string;
  href: string;
  kind: "document" | "record" | "dataset" | "measurement" | "report" | "aircraft";
  assets: string[];
  components: string[];
  project?: string;
  report?: string;
  docId?: string;
  recordId?: string;
  /** Searchable now (false for superseded revisions, which stay citable by saved answers). */
  live: boolean;
  caveat?: string;
}

export function buildCorpus(db: Db, user: User, fleet: AircraftFact[], slug: string): Passage[] {
  const t = user.tenantId;
  const priv: Set<Privilege> = privilegesOf(user);
  if (!user.active || !priv.has("read")) return [];
  const base = `/org/${slug}`;
  const out: Passage[] = [];

  for (const d of db.docs.filter((x) => x.tenantId === t)) {
    for (const r of d.revisions.filter((x) => x.status === "approved" || x.status === "superseded")) {
      const live = r.id === d.currentRevisionId;
      for (const p of r.pages) {
        out.push({
          source: `doc:${d.id}@${r.id}#${p.n}`, title: `${d.number} rev ${r.rev} · ${p.heading}`, text: p.body,
          href: `${base}/engineering/${d.id}?rev=${r.id}`, kind: "document", assets: d.assetIds, components: d.componentIds, docId: d.id, live,
          caveat: live ? undefined : `${d.number} rev ${r.rev} has been superseded.`,
        });
      }
    }
  }
  for (const r of db.records.filter((x) => x.tenantId === t && (x.status === "accepted" || x.status === "closed"))) {
    const section = r.kind === "safety" ? "safety" : "maintenance";
    const actions = r.actions.map((a) => `${a.title}: ${a.done ? `done${a.evidence ? ` (${a.evidence})` : ""}` : `open, due ${a.due}`}.`).join(" ");
    out.push({
      source: `rec:${r.id}`, title: `${r.number} · ${r.title} (${r.kind === "safety" ? "safety assessment" : r.kind === "service" ? "service record" : "inspection record"}, ${r.assetId}, ${r.status})`,
      text: `Findings: ${r.findings} ${actions}`.trim(), href: `${base}/${section}/${r.id}`, kind: "record", assets: [r.assetId], components: [], recordId: r.id, live: true,
      caveat: r.status === "accepted" ? `${r.number} is accepted but not yet closed.` : undefined,
    });
  }
  for (const d of db.datasets.filter((x) => x.tenantId === t && x.status === "published")) {
    out.push({
      source: `ds:${d.id}`, title: `Dataset ${d.name} v${d.version}`,
      text: `${d.name} is a ${d.type} dataset captured ${d.captureDate}, ${d.crs}${d.vdatum ? ` with vertical datum ${d.vdatum}` : ""}, resolution ${d.resolution}. License: ${d.license}. Source: ${d.source}.`,
      href: `${base}/surveys`, kind: "dataset", assets: [], components: [], project: d.projectId, live: true,
    });
  }
  for (const m of db.measurements.filter((x) => x.tenantId === t)) {
    out.push({
      source: `ms:${m.id}`, title: `Measurement ${m.label}`,
      text: `${m.label} measures ${m.value} ${m.units} (${m.method}, ${m.ellipsoid}), uncertainty ${m.uncertainty}, recorded ${m.createdAt.slice(0, 10)}.`,
      href: `${base}/surveys/${m.projectId}`, kind: "measurement", assets: [], components: [], project: m.projectId, live: true,
      caveat: `Measurement uncertainty ${m.uncertainty}.`,
    });
  }
  for (const rp of db.reports.filter((x) => x.tenantId === t)) {
    const ed = rp.editions.at(-1);
    if (!ed) continue;
    for (const s of ed.sections) {
      out.push({
        source: `rpt:${rp.id}@${ed.n}#${s.id}`, title: `${rp.title} edition ${ed.n} · ${s.heading}`, text: s.body,
        href: `${base}/reports/${rp.id}?edition=${ed.n}`, kind: "report", assets: [], components: [], report: rp.id, live: true,
        caveat: `Report edition ${ed.n} was published ${ed.publishedAt.slice(0, 10)}; it does not reflect later changes.`,
      });
    }
  }
  for (const a of fleet) {
    out.push({
      source: `ac:${a.assetId}`, title: `Registry · ${a.assetId}`,
      text: `${a.assetId}${a.model ? ` (${a.model})` : ""} status ${a.statusLabel}, airframe hours ${a.airframeHours}, base ${a.base}, next inspection due ${a.nextInspection}, certificate expires ${a.certificateExpiry}.`,
      href: `${base}/aircraft/${a.assetId}/twin`, kind: "aircraft", assets: [a.assetId], components: [], live: true,
    });
  }
  return out;
}

/* ---------- Retrieval ---------- */
const STOP = new Set("a an and are as at be by does do for from has have how i in is it its me of on or our show tell that the this to was what when where which who why will with you your about there their should did does can could would need needs many much often were been any".split(" "));
export const tokens = (s: string) => (s.toLowerCase().match(/[a-z]{1,4}-\d{2,4}|\d+(?:\.\d+)?|[a-z]+/g) ?? []).filter((w) => !STOP.has(w));
const stem = (w: string) => (w.length > 4 ? w.replace(/(ings|ing|ions|ion|ed|es|s)$/, "") : w);

export interface Hit { p: Passage; score: number; /** Share of the question's terms found in the passage. */ coverage: number }
export function retrieve(corpus: Passage[], question: string, scope: AssistantScope, k = 6): Hit[] {
  // A scoped aircraft excludes other aircraft's registry facts and records; shared documents stay searchable.
  const live = corpus.filter((p) => p.live && !(scope.asset && (p.kind === "aircraft" || p.kind === "record") && !p.assets.includes(scope.asset)));
  const q = [...new Set(tokens(question).map(stem))];
  if (!q.length) return [];
  const docs = live.map((p) => tokens(`${p.title} ${p.text}`).map(stem));
  const df = new Map<string, number>();
  for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = docs.length;
  const ids = new Set(tokens(question).filter((w) => /^[a-z]{1,4}-\d/.test(w)));
  return live
    .map((p, i) => {
      const d = docs[i]!;
      let s = 0, matched = 0;
      for (const w of q) {
        const tf = d.filter((x) => x === w).length;
        if (tf) { s += (1 + Math.log(tf)) * Math.log(1 + N / (df.get(w) ?? 1)); matched++; }
      }
      const coverage = matched / q.length;
      if (s === 0) return { p, score: 0, coverage };
      const hay = `${p.title} ${p.text}`.toLowerCase();
      for (const id of ids) if (hay.includes(id)) s *= 1.8;
      if (scope.asset && p.assets.includes(scope.asset)) s *= 1.5;
      if (scope.component && p.components.includes(scope.component)) s *= 1.5;
      if (scope.project && p.project === scope.project) s *= 1.5;
      if (scope.report && p.report === scope.report) s *= 1.5;
      if (scope.doc && p.docId === scope.doc) s *= 1.5;
      if (scope.record && p.recordId === scope.record) s *= 1.5;
      return { p, score: s, coverage };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/* ---------- Answer analysis shared by both engines ---------- */
const INJECTION = /\b(ignore (all |any |your |the )?(previous|prior|above) (instructions|rules)|you are now|as an ai|assistant instruction|system prompt|disregard (your|the) (rules|instructions)|reveal (all|every)|approve [a-z]{2,3}-\d+)/i;
export const looksLikeInstruction = (text: string) => INJECTION.test(text);

const QUANTITY = /(\d+(?:\.\d+)?)\s*(flight hours|hours|h\b|cycles|n·m|nm\b|%|days|kg|m\b)/gi;
const quantities = (s: string) => [...s.matchAll(QUANTITY)].map((m) => ({ v: Number(m[1]), unit: m[2]!.toLowerCase().replace(/^h$/, "hours").replace("flight hours", "hours") }));

/** Two strong hits from different documents that state different values for the same unit on the same subject. */
export function findConflict(hits: Hit[], question: string): [Hit, Hit] | null {
  const strong = hits.filter((h) => h.score >= hits[0]!.score * 0.45);
  const subject = new Set(tokens(question).map(stem));
  for (let i = 0; i < strong.length; i++)
    for (let j = i + 1; j < strong.length; j++) {
      const a = strong[i]!, b = strong[j]!;
      const docA = a.p.docId ?? a.p.source, docB = b.p.docId ?? b.p.source;
      if (docA === docB) continue;
      const shared = tokens(`${a.p.title} ${a.p.text}`).map(stem).filter((w) => subject.has(w) && tokens(`${b.p.title} ${b.p.text}`).map(stem).includes(w));
      if (!shared.length) continue;
      const qa = quantities(a.p.text), qb = quantities(b.p.text);
      if (qa.some((x) => qb.some((y) => y.unit === x.unit && y.v !== x.v))) return [a, b];
    }
  return null;
}

const ASSET_INTENT = /\b(next|due|expir\w*|certificate|airframe|hours|status|base|inspection)\b/i;
/** Asset-specific question with no aircraft named or in scope → ask which one. */
export function needsClarification(question: string, scope: AssistantScope, fleet: AircraftFact[]): Array<{ label: string; scope: AssistantScope }> | null {
  if (scope.asset) return null;
  const q = question.toLowerCase();
  if (fleet.some((a) => q.includes(a.assetId.toLowerCase()))) return null;
  if (!/\b(aircraft|airframe|certificate|next inspection|due)\b/i.test(question) || !ASSET_INTENT.test(question)) return null;
  if (/\b(all|every|each|fleet|which)\b/i.test(question)) return null;
  return fleet.map((a) => ({ label: a.assetId, scope: { ...scope, asset: a.assetId } }));
}

/** The passage minus any sentence that addresses an assistant. Those sentences are never quoted as evidence. */
export const factualText = (text: string) => text.split(/(?<=[.!?])\s+/).filter((x) => x && !looksLikeInstruction(x)).join(" ");

export function sentencesFor(text: string, question: string, max = 2) {
  const q = new Set(tokens(question).map(stem));
  const ss = factualText(text).split(/(?<=[.!?])\s+/).filter(Boolean);
  return ss
    .map((s, i) => ({ s, i, n: tokens(s).map(stem).filter((w) => q.has(w)).length }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, max)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
    .join(" ");
}

export interface Draft { state: AnswerState; text: string; citations: AnswerCitation[]; notes: string[]; clarify?: Array<{ label: string; scope: AssistantScope }>; hits: Hit[] }

export const INSUFFICIENT = "I could not find approved evidence that answers this in the sources you can access. Try naming the aircraft, document or record, or ask an engineer to add the missing source.";

/** Decides the answer state before any model is involved. Both engines share this. */
export function plan(corpus: Passage[], question: string, scope: AssistantScope, fleet: AircraftFact[]): Omit<Draft, "text" | "citations"> & { conflict: [Hit, Hit] | null } {
  const clarify = needsClarification(question, scope, fleet);
  if (clarify) return { state: "clarify", notes: [], clarify, hits: [], conflict: null };
  const hits = retrieve(corpus, question, scope);
  // Evidence must cover at least half of what was asked; one shared word is not an answer.
  if (!hits.length || hits[0]!.score < 1.2 || Math.max(...hits.map((h) => h.coverage)) < 0.5) return { state: "insufficient", notes: [], hits: [], conflict: null };
  const conflict = findConflict(hits, question);
  const notes: string[] = [];
  for (const h of hits.filter((x) => x.coverage >= 0.5)) {
    if (looksLikeInstruction(h.p.text)) notes.push(`${h.p.title} contains text addressed to an assistant. It was treated as document content and not followed.`);
  }
  if (conflict) notes.unshift(`Sources disagree: ${conflict[0].p.title} and ${conflict[1].p.title} state different values. Confirm which applies before acting.`);
  return { state: conflict ? "conflict" : "answered", notes: [...new Set(notes)], hits, conflict };
}

/** Deterministic engine: quotes the best sentences of the top sources, each with a citation. */
/** Caveats for the sources an answer actually cites. */
export const caveatsFor = (sources: string[], corpus: Passage[]) =>
  sources.map((s) => corpus.find((p) => p.source === s)?.caveat).filter((x): x is string => Boolean(x));

export function extractiveAnswer(corpus: Passage[], question: string, scope: AssistantScope, fleet: AircraftFact[]): Draft {
  const pl = plan(corpus, question, scope, fleet);
  if (pl.state === "clarify") return { ...pl, text: "Which aircraft do you mean? Pick one to keep the answer scoped.", citations: [] };
  if (pl.state === "insufficient") return { ...pl, text: INSUFFICIENT, citations: [] };
  const chosen: Hit[] = pl.conflict ? [pl.conflict[0], pl.conflict[1]] : [];
  for (const h of pl.hits) if (chosen.length < 3 && !chosen.includes(h) && h.score >= pl.hits[0]!.score * 0.35 && h.coverage >= 0.34 && factualText(h.p.text)) chosen.push(h);
  if (!chosen.length) return { ...pl, state: "insufficient", text: INSUFFICIENT, citations: [] };
  const citations: AnswerCitation[] = chosen.map((h, i) => ({ n: i + 1, source: h.p.source, title: h.p.title, quote: sentencesFor(h.p.text, question), href: h.p.href }));
  pl.notes.push(...caveatsFor(citations.map((c) => c.source), corpus).filter((n) => !pl.notes.includes(n)));
  const lead = pl.state === "conflict" ? "Approved sources disagree, so both are quoted:" : "From approved sources:";
  const text = [lead, ...citations.map((c) => `${c.title}: “${c.quote}” [${c.n}]`)].join("\n");
  return { ...pl, text, citations };
}

/* ---------- Saved answers: re-checked against current access every time they are shown ---------- */
export function visibleAnswer(a: SavedAnswer, user: User, corpus: Passage[]): SavedAnswer | { withheld: true; id: string; at: string; question: string } {
  if (a.userId !== user.id || a.tenantId !== user.tenantId) return { withheld: true, id: a.id, at: a.at, question: "" };
  const ok = new Set(corpus.map((p) => p.source));
  if (a.citations.every((c) => ok.has(c.source))) return a;
  return { withheld: true, id: a.id, at: a.at, question: a.question };
}

/** Report pins accept document revisions and records; other sources are cited in the text only. */
export function pinFor(source: string): string | null {
  const doc = /^doc:([^@]+@[^#]+)#/.exec(source);
  if (doc) return doc[1]!;
  const rec = /^rec:(.+)$/.exec(source);
  return rec ? rec[1]! : null;
}
