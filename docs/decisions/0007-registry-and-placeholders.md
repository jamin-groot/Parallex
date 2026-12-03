# 0007 Aircraft registry in the store, and no placeholder controls

Status: accepted · 2026-12-03

## Context

Several controls were placeholders:

- The Aircraft page said "register, import and edit arrive with increment 2".
- The map preview had a disabled "Save comparison" button and fixed elevation and slope values.
- The top bar's jobs and settings buttons did nothing.
- The twin page's menu button did nothing.

The fleet itself was fixture data, read directly in about ten places. A registered aircraft therefore could not show up anywhere.

## Decision

- **The fleet lives in the tenant store** (`db.aircraft`).
  - It is seeded from the fictional fixture fleet when the store is created.
  - It is backfilled the same way when an older store is loaded.
  - Every consumer reads it through `fleetOf(db, tenantId)` (`lib/fleet.ts`): Map, Aircraft, twin, Maintenance and Safety record forms, Analytics, Operations dispatch checks and the Assistant.
- **Registry rules are pure functions** in `lib/fleet.ts`, unit-tested:
  - **IDs** look like `PX-1030` and are unique within the organization.
  - **Model:** matched by id or name.
  - **Airframe hours:** can only go up.
  - **Retired** is final; a retired entry is read-only and leaves the record forms and the Map.
  - **Status label** is derived from lifecycle state, inspection due date and certificate expiry, so it can't drift from them.
- **Server actions** `aircraftRegister`, `aircraftEdit` and `aircraftImport`:
  - Go through `run()`, so tenant, privilege and audit are checked on the server.
  - Register and import need `create`; edit needs `update`.
  - Register and import carry an idempotency token.
  - Import is all-or-nothing, and rows for registered aircraft are skipped, so re-sending a file is harmless.
- **Saved comparisons** (`db.comparisons`, `comparisonSave`):
  - Record two acquisitions of a study area, the point's elevation and slope, a note, the author and the time.
  - Elevation and slope are read in the browser from the public Terrarium tile at z15 (central-difference slope).
  - Saved comparisons are listed in the preview and on the matching survey project page.
- **Top bar:**
  - The jobs button lists the organization's survey imports from `GET /org/{org}/jobs`, which is tenant-scoped and needs `read`. It shows a count badge and refreshes every 5 s while open.
  - The gear button opens Admin.
  - The twin page's menu button returns to the registry.

## Consequences

- Fixture `aircraft` is now only seed data; new code must not read it directly.
- Hiding all placeholder text means every visible control does something. Remaining gaps are listed in `docs/traceability.md`, not in the UI.
