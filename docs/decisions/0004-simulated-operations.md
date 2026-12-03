# ADR 0004 · Simulated operations console

Status: accepted · 3 December 2026 · Requirement links: Master PRD scope boundary §1, P01, P02, P07, P08, Visual PRD §4

## Context

The product owner wanted a live operations console like the ones in the reference videos. PARALLAX is civilian only (Master PRD §1). This decision adds that console for the operator's **own** fleet, using **simulated** traffic.

## Decision

1. **Scope.**
   - The console simulates one survey day for the Coastal Fleet: four fictional flights, a heliport restriction that is always active, and an event restriction with a time window.
   - It does not detect, track or act on anyone else's aircraft. There is no targeting, interception or mitigation.
   - The only responses are safe outcomes for the operator's own flights: hold, resume, reroute along a pre-planned diversion, or return to base.
   - Nothing connects to a real aircraft, a ground station or a live traffic feed.
2. **Pure, deterministic engine.** `apps/web/lib/ops.ts` derives each flight's state at scenario second `t` from the mission and the responses given so far. Scrubbing back replays exactly what happened, and a response given later never changes earlier state. The engine raises three kinds of alert, looking 60 s ahead in 5 s steps:
   - **Separation:** two flights closer than 150 m horizontally and 30 m vertically.
   - **Restriction entry:** a flight entering an active zone below its ceiling.
   - **Battery:** a flight's battery falls to what it needs to get home with a 15 % reserve, plus a small margin.

   Each alert proposes responses. In a conflict, the flight with less battery margin gives way.
3. **Dispatch follows the records.** A flight is grounded when its aircraft's certificate has expired, its inspection is overdue, or it is not in service, using the same registry as Aircraft and Maintenance. In the seed, PX-1021 is grounded for an overdue inspection.
4. **Responses are server actions.** `opsCommand` and `opsRestart` go through `run()`:
   - The tenant comes from the route, and the member needs update privilege.
   - The response is checked against the simulated state (`commandBlock`).
   - Retries are idempotent.
   - Each response is written to the audit log.

   Viewers can watch but cannot respond.
5. **Tenant isolation.** Responses are stored per tenant and filtered by `pageCtx`. An organization without a scenario gets an empty state rendered on the server, so no scenario data is sent to it.

## Consequences

- There is one scenario, and its diversions are pre-planned. Authoring scenarios, planning missions and generating routes automatically are future work.
- Alerts are not yet saved as safety occurrences, and the assistant cannot answer questions about operations.
- The playback clock runs in the browser; responses record the scenario second at which they were given.
