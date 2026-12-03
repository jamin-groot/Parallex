# Requirement traceability

Status as of 3 December 2026.

- **Done (dev)**: the workflow runs end to end in the UI against the development tenant store, with server-side authorization and audit ([ADR 0002](decisions/0002-server-actions-and-dev-tenant-store.md)). It is not on production infrastructure.
- **Partial**: some acceptance criteria are missing; they are listed in the Outstanding column.
- **Not started**: nothing is built.

| ID | Status | Evidence | Outstanding |
|---|---|---|---|
| P01 Global workspace | Partial | `components/Workspace.tsx` and `WorkspaceMap.tsx`: MapLibre with USGS imagery, study-area rings, layer toggles, URL-shareable selection | Saved views, globe (Cesium), clustering |
| P02 Registry and fleets | Partial | `/aircraft` registry, fleet list, asset cards | CRUD, import, archive, persistence |
| P03 Digital twin | Partial | `TwinViewer.tsx`: picking, named views, isolate, keyboard orbit, WebGL fallback | GLB manifests, section plane, exploded view |
| P04 Survey ingest | Partial | `/surveys`: create import with license and CRS; phase stepper derived from time; unknown CRS quarantines until an EPSG code is reviewed; checksum mismatch fails; failed derivative retries; cancel; publish creates an immutable dataset version and supersedes the prior one; catalog table | Real multipart upload and resume, STAC and 3D Tiles, background workers |
| P05 Spatial analysis | Partial | `/surveys/{project}`: keyboard swipe between USGS topographic and orthoimagery; click or type two points; server recomputes the Vincenty WGS 84 length and stores inputs, method, ellipsoid and uncertainty. Unit-tested against the Vincenty 1975 reference line (±1 cm) | Area, elevation profile, raster difference, vertical-datum compatibility check, GeoJSON export |
| P06 Engineering | Done (dev) | `/engineering`: revisions, page-level diff (added, changed, removed), draft edit, submit, approve or return with a required reason, no self-approval, approved and superseded revisions read-only, comments with resolve | PDF and office preview, text search with page citations |
| P07 Maintenance and safety | Done (dev) | `/maintenance` and `/safety`: create, findings and evidence, submit, return with reason, accept by a different person, close blocked by open corrective actions, overdue flags, history timeline. Safety attachments are visible only with `safety_restricted`; viewers see a withheld notice | Reminders and notifications, certificate expiry schedules, printable sign-off record |
| P08 Collaboration | Partial | Revision-scoped and record comments with resolve | Mentions, assignments, notifications, map annotations |
| P09 Search and analytics | Partial | `/analytics`: KPIs and charts computed per request from tenant-scoped data, freshness timestamp, chart table alternatives, drill-through links, CSV export gated by `export` and audited | Tenant-wide search, saved searches, configurable dashboards |
| P10 Reports and schedules | Partial | `/reports`: draft editing with change markers, publish takes an immutable snapshot that pins source revisions, edition history, schedule pause and resume, next run in the schedule's time zone (DST unit-tested), delivery history with skipped reason, print to PDF | Delivery worker, replay without duplicates, recipient permission check at send time |
| P11 AI assistant | Partial | `/assistant` plus "Ask assistant" links on twin, document, record, survey and report pages, which set the scope. The corpus is filtered by permission and holds approved material only. Citations name the revision and page, section or record. Answer states are answered, conflict (both sources cited), insufficient and clarify (aircraft picker). Injected instructions are flagged and never quoted. Saved answers are withheld once a source is gone. Answers can be drafted into a report for a person to publish. Optional Claude engine ([ADR 0003](decisions/0003-assistant-grounding-and-safety.md)) | Model path not run live and no mocked test for it; no embeddings index; no streaming; PDF page images not cited |
| P12 Tenant administration | Partial | `/admin`: members and deactivation (no self-deactivation, at least one owner kept), role-permission matrix, API keys (secret shown once, hash stored, revoke, expiry), audit log with filter, "Act as" dev session | SSO, SCIM, invites, webhooks, org switcher |
| P13 Data governance | Partial | Dataset license and source recorded; audit of every write and refusal; demo reset | Retention, legal hold, backups, quotas |
| Tenant isolation | Partial | Every row has a `tenantId`; pages and actions scope by the route tenant; cross-tenant ids return 404 (browser fetch checked: `/org/highline/maintenance/rec_336`, `/org/northwind/engineering/doc_hl`) | Row-level security, two-tenant automated test matrix |

| Gate | Status | Evidence |
|---|---|---|
| V01 Frame | Partial | Module pages checked at 1600×1200; responsive rules at 1280 and 1000 px are not screenshot-verified |
| V06 Accessibility | Partial | Labeled form controls, status and alert live regions on outcomes, keyboard swipe range with `aria-valuetext`, tables with captions, `aria-current` on tabs and revisions. No screen-reader run yet |
| V08 Design review | Partial | Modules reuse the video-derived panels, row tiles, outline tabs, status dots and chips ([ADR 0001](decisions/0001-visual-reference-evidence.md)) |

## Addendum: simulated operations (ADR 0004)

| Item | Status | Evidence | Missing |
|---|---|---|---|
| OPS-1 Live operations map | Done | `/operations`: simulated tracks, planned and diverted routes, 60 s look-ahead, restriction rings, separation lines, play, pause, 1×/4×/10× speed and scrubbing | Scenario authoring |
| OPS-2 Deconfliction alerts | Done | Separation, restriction entry and battery-reserve alerts, predicted up to 60 s ahead, each with suggested safe responses | Weather and wind limits |
| OPS-3 Operator responses | Done | Hold, resume, reroute and return to base as audited server actions, checked against the simulated state; viewers watch only | Responses are not saved as safety occurrences |
| OPS-5 3D view | Partial | 2D/3D switch. With no key, USGS imagery on public elevation, with flights, routes, look-ahead lines, conflicts and restriction volumes at altitude; orbit and zoom work. With a key, Google Photorealistic 3D Tiles with tile attribution; an invalid key falls back to public terrain ([ADR 0005](decisions/0005-3d-operations-view.md)) | Google tiles not seen with a valid key; overlay alignment on them not checked |
| OPS-4 Airworthiness gate | Done | Flights whose aircraft has an expired certificate, an overdue inspection or is out of service are grounded (PX-1021) | — |

## Tests

`npm test` runs:

- the token contrast pairs (`packages/ui`),
- 12 domain tests (`apps/web/tests/domain.test.ts`): record and revision state machines, self-review block, required return reason, idempotent repeats, import phases and quarantine, Vincenty reference line, DST-aware schedules, and tenant tags on every seeded row.
- 9 assistant tests (`apps/web/tests/assistant.test.ts`): the corpus is approved-only and tenant-isolated, a conflict cites both sources, a precise torque citation, the insufficient state, clarify then a scoped answer that does not cite other aircraft, an injection that leaks nothing and writes nothing, saved answers withheld after deletion, for another member or after deactivation, revision pins, scope boost.
- 6 operations tests (`apps/web/tests/ops.test.ts`): the airworthiness gate, determinism, a restriction predicted before entry and cleared by the diversion, hold and resume, a conflict and low battery cleared by returning the weaker flight, and server-side validation of responses.
- 5 terrain tests (`apps/web/tests/terrain.test.ts`): Terrarium decoding with sea-surface clamping, tile maths, the scene axes and round trip, bilinear sampling, and route densifying.
