# ADR 0003 · Assistant grounding, permissions and injection safety

Status: accepted · 3 December 2026 · Requirement links: Master PRD P11, §4 invariants

## Context

P11 asks for an assistant that searches only authorized, approved evidence and cites the exact version and page or section. It must:

- say when sources disagree or evidence is missing,
- ask a clarifying question when the scope is unclear,
- draft report text that a person publishes.

Its acceptance criteria add two rules:

- text inside a document cannot expand retrieval, change permissions or cause a write;
- deleting or revoking a source removes it from later answers.

## Decision

1. **Permission filter before the model.** `buildCorpus(db, user, …)` (`apps/web/lib/evidence.ts`) builds the passage set for one member from that member's roles and tenant. The model never sees anything outside it.
   - Only approved material is indexed: current approved document revisions, accepted or closed records, published datasets, measurements, the latest published report edition, and the fleet registry.
   - Superseded revisions are kept but marked so answers can warn.
   - Restricted safety attachments are never indexed.
   - A deactivated member gets an empty corpus.
2. **The state is decided before the model runs.** `plan()` sets the answer state (answered, conflict, insufficient, clarify) from retrieval alone. The rules are deterministic: a coverage threshold, and a conflict check for the same subject and unit with different values. A model therefore cannot "answer" when evidence is missing, and it cannot hide a conflict. When there is a conflict, both sources are always cited.
3. **Two engines.**
   - With `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` set, `claude-opus-5-5` writes the answer. It is called through `@anthropic-ai/sdk` 1.17.0 (Apache-2.0, pinned exact), with:
     - adaptive thinking and medium effort,
     - `fallbacks: "default"`,
     - each passage sent as a `search_result` block with citations enabled, so each citation points back to a passage source id.
   - Without a key, or on any API error, an extractive engine quotes the best sentences directly.
   - An answer with no citations is downgraded to insufficient.
4. **No tools.** The model receives no tools, and the assistant code path has no write except saving the answer itself. "Add to report draft" is a separate server action. It runs only when the member asks for it, checks the member's update privilege, and creates a draft section that a person must publish.
5. **Injection handling.**
   - Sentences that address an assistant are flagged.
   - Those sentences are never quoted as evidence; only the rest of the passage is.
   - The answer notes that the instruction was not followed.
   - The system prompt tells the model to treat source text as data.
6. **Saved answers are re-checked on display.** Answers are visible only to the member who asked. Each time one is shown, its citations are matched against that member's current corpus. If any cited source is gone (deleted, superseded or no longer permitted), the answer is withheld rather than shown from the stored copy.

## Consequences

- Retrieval is TF-IDF over passages with ID and scope boosts. It is good enough for the seeded corpus. A production index needs embeddings and tenant-partitioned storage, and the same filter must still apply before ranking.
- Setting the key sends the member's permitted passages to Anthropic. Tenants need to be told before it is enabled.
- The model path has not been run live in development (no key), and it has no mocked unit test yet.
