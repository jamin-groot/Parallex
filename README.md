# PARALLAX

Civilian aerospace records, digital twins and historical survey evidence.

Specifications: [Master Product PRD](docs/PARALLAX-Master-PRD.md) · [Visual and Design Implementation PRD](docs/PARALLAX-Visual-Design-PRD.md).
The two PRDs link to each other by file name, so keep them together in `docs/`.

## Status

All modules are routed: Map, Aircraft, Surveys, Engineering, Maintenance, Safety, Analytics, Reports, Assistant and Admin.

The assistant answers only from approved sources the member can open and cites each one. Without a key it quotes sources directly. Set `ANTHROPIC_API_KEY` on the server to have `claude-opus-5-5` write the answers. This sends the member's permitted passages to Anthropic. See [ADR 0003](docs/decisions/0003-assistant-grounding-and-safety.md).

Modules that change data use server actions over a development tenant store (`apps/web/.data/db.json`, seeded and resettable from Admin → Data and session). Every action checks the tenant and the member's privilege on the server and writes an audit event. Use **Act as** in a module header to switch between the seeded members:

| Member | Roles |
|---|---|
| Ana | engineer, records contributor |
| Ben | approver |
| Dee | owner, admin |
| Sam | survey analyst |
| Cy | viewer |

Production database, identity and workers are not built yet. See [traceability](docs/traceability.md) and [ADR 0002](docs/decisions/0002-server-actions-and-dev-tenant-store.md).

## Workspace

| Path | Contents |
|---|---|
| `packages/ui` | `tokens.css` (semantic tokens), `src/styles.css`, React components, icon set, contrast check |
| `packages/fixtures` | Fictional tenants, aircraft, model revisions, study areas, component tree |
| `apps/web` | Next.js App Router app under `/org/{org}/`: `workspace`, `aircraft`, `surveys`, `engineering`, `maintenance`, `safety`, `analytics`, `reports`, `assistant`, `admin` |
| `apps/web/lib` | `domain.ts` (pure rules), `actions.ts` (server actions), `db.ts` (dev store), `session.ts` (roles), `seed.ts`, `evidence.ts` (assistant corpus and retrieval), `assistant.ts` (Claude engine) |
| `docs/decisions` | Architecture and design decision records |
| `docs/reference-frames` | Frames sampled from the reference videos (internal review only; third-party watermark) |

## Runtimes and commands

Node ≥ 20.9 (`.nvmrc`), npm workspaces, lockfile `package-lock.json`.

```bash
npm install
npm run dev          # http://localhost:3100
npm run lint
npm run typecheck
npm test             # token contrast pairs + domain and assistant tests
npm run build
```

Pinned renderer stack: Next 16.5.0, React 19.3.1, MapLibre GL 6.20.0 (BSD-3-Clause), three 0.187.0 (MIT), @react-three/fiber 9.8.2 (MIT), @anthropic-ai/sdk 1.17.0 (Apache-2.0). The MapLibre worker is copied to `public/vendor/` at `predev`/`prebuild`, so it is served from our own origin.

Imagery: USGS The National Map `USGSImageryOnly` tiles (public domain), attributed on the map.
