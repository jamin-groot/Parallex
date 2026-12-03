# PARALLAX

Civilian aerospace records, digital twins and historical survey evidence.

Specifications: [Master Product PRD](docs/PARALLAX-Master-PRD.md) · [Visual and Design Implementation PRD](docs/PARALLAX-Visual-Design-PRD.md).
The two PRDs link to each other by file name, so keep them together in `docs/`.

## Status

All modules are routed: Map, Operations, Aircraft, Surveys, Engineering, Maintenance, Safety, Analytics, Reports, Assistant and Admin.

**Aircraft** is a working registry: register, edit and import from CSV, with status derived from inspection and certificate dates. The registry feeds every other module ([ADR 0007](docs/decisions/0007-registry-and-placeholders.md)). On the **Map**, the study-area preview saves comparisons with the point's real elevation and slope. The layout works from phone to wide desktop ([ADR 0006](docs/decisions/0006-compact-density.md)).

**Operations** is a simulated live console for the organization's own fleet. Flights follow their planned routes, and the console predicts separation conflicts, restricted-airspace entries and low batteries up to 60 s ahead. Operators respond with hold, reroute or return to base, and each response is audited. No real aircraft is involved. The **3D** switch shows the same scene in 3D, with flights at altitude. With no key it uses USGS imagery on public elevation data. Set `GOOGLE_MAPS_API_KEY` to use Google Photorealistic 3D Tiles instead ([ADR 0005](docs/decisions/0005-3d-operations-view.md)). See [ADR 0004](docs/decisions/0004-simulated-operations.md).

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
| `apps/web` | Next.js App Router app under `/org/{org}/`: `workspace`, `operations`, `aircraft`, `surveys`, `engineering`, `maintenance`, `safety`, `analytics`, `reports`, `assistant`, `admin` |
| `apps/web/lib` | `domain.ts` (pure rules), `actions.ts` (server actions), `db.ts` (dev store), `session.ts` (roles), `seed.ts`, `evidence.ts` (assistant corpus and retrieval), `assistant.ts` (Claude engine), `ops.ts` (operations simulation) |
| `docs/decisions` | Architecture and design decision records |
| `docs/reference-frames` | Frames sampled from the reference videos (internal review only; third-party watermark) |

## Runtimes and commands

Node ≥ 20.9 (`.nvmrc`), npm workspaces, lockfile `package-lock.json`.

```bash
npm install
npm run dev          # http://localhost:3100
npm run lint
npm run typecheck
npm test             # token contrast pairs + domain, assistant, operations and terrain tests
npm run build
```

Pinned renderer stack: Next 16.5.0, React 19.3.1, MapLibre GL 6.20.0 (BSD-3-Clause), three 0.187.0 (MIT), @react-three/fiber 9.8.2 (MIT), @anthropic-ai/sdk 1.17.0 (Apache-2.0), 3d-tiles-renderer 0.5.4 (Apache-2.0). The MapLibre worker is copied to `public/vendor/` at `predev`/`prebuild`, so it is served from our own origin.

Imagery: USGS The National Map `USGSImageryOnly` tiles (public domain), attributed on the map.

## Optional keys

Put these in `apps/web/.env.local`. Git ignores that file. Restart `npm run dev` after changing it.

| Variable | Enables | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude-written assistant answers | Sends the member's permitted passages to Anthropic |
| `GOOGLE_MAPS_API_KEY` | Google Photorealistic 3D Tiles in Operations → 3D | Needs a Google Cloud project with billing and the Map Tiles API enabled. The key reaches the browser, so restrict it to your site's referrers and the Map Tiles API. Google charges per use. |
