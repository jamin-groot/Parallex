# ADR 0002 · Server actions over a development tenant store

Status: accepted · 3 December 2026 · Requirement links: Master PRD §2, §4, P04–P07, P09, P10, P12, P13

## Context

The user asked for the Surveys, Engineering, Maintenance, Safety, Analytics, Reports and Admin modules to work, not only render. The PRD's target stack (PostgreSQL with row-level security, OIDC broker, job workers, object storage) is not provisioned in this workspace. The modules still need real writes, authorization and audit so the workflows can be exercised and tested.

## Decision

1. **Mutations are Next.js server actions** in `apps/web/lib/actions.ts`. Every action goes through one `run()` wrapper:
   - resolves the tenant from the route slug,
   - resolves the acting member *of that tenant*,
   - checks the privilege,
   - applies the change inside one serialized write,
   - appends an audit event (refusals are audited with `result: denied`),
   - redirects with a status message.
   No action trusts the browser's view of permissions.
2. **Pure domain rules** live in `apps/web/lib/domain.ts`, which has no I/O:
   - record and revision state machines,
   - the no-self-review rule,
   - the import phase derivation,
   - Vincenty geodesics,
   - schedule time-zone math.

   Pages, actions and the unit tests (`apps/web/tests/domain.test.ts`) all share it.
3. **Development store.** This is a JSON document at `apps/web/.data/db.json`, seeded from `lib/seed.ts`. It is written atomically (temp file and rename), and writes are serialized through a promise queue. Every row carries `tenantId`, and `lib/page.ts` scopes all page reads to the route's tenant. Cross-tenant ids return 404.
4. **Development session.** The acting member is picked with "Act as" and stored in an httpOnly cookie. If the cookie names a member of another tenant, the session falls back to that tenant's default member, so the cookie never grants access across tenants.
5. **Retry safety.**
   - **Create forms** carry a one-time `idem` token, and repeated submissions are no-ops.
   - **State transitions** that reach a status the record already has return "already …" instead of writing twice.
   - **Imports** derive their phase from timestamps, so reloads and retries never double-process a run.
   - **Publishing** an import or a report edition is terminal and immutable.
6. **Secrets.** API key secrets are returned once through `useActionState` and never stored. Only the prefix and a SHA-256 hash are stored.

## Consequences

- The workflows run end to end today and are testable. Swapping in PostgreSQL means replacing `lib/db.ts` and `lib/session.ts`; the actions and domain rules stay as they are.
- **Not production-grade:**
  - a single process and a single file,
  - no row-level security,
  - no OIDC or SCIM,
  - no real file upload (imports take a file *name* and simulate the pipeline phases),
  - no delivery worker (schedules compute their next run, but nothing is sent).
- The new dependency is `server-only` 0.0.1 (MIT), from the React/Next team. It turns any client import of the store into a build error.
