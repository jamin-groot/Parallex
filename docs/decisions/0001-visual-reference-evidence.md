# ADR 0001 · Visual reference evidence and token amendment

Status: accepted · 3 December 2026 · Requirement links: Visual PRD §1, §3, V08

## Context

The [Visual and Design Implementation PRD](../PARALLAX-Visual-Design-PRD.md) §1 asks for an evidence table once the original reference media became available. Two MP4 files have now been reviewed:

| Ref | File | Length / size | Content |
|---|---|---|---|
| A | `cd9b744540a553313747066ae64bde11.mp4` | 19.6 s · 1600×1200 · 30 fps | Map-first operations workspace with left panel stack, satellite base map, ring annotations, legend, asset cards |
| B | `82f9e645fe3f1f3338565aea6cfba8e2.mp4` | 26.9 s · 1600×1200 · 30 fps | Aircraft system-status screen with wireframe airframe, highlighted component, charts and module cards |

Both videos carry a third-party studio watermark ("fuselab creative") and a third-party "DF" logo. Their subject is a military drone command console (patrol areas, waypoints, live FPV HUD, "ISR / Surveillance", "Take control").

## Decision

1. **Adopt the visual system closely**: surfaces, colors, type scale, panel anatomy, row tiles, status dots and chips, segmented tabs, KPI tiles with spark charts, striped bar chart, segmented readiness meter, ring annotations with curved labels, compass, map control stack, bottom asset cards, wireframe airframe with glowing component.
2. **Do not copy brand or content.** The logo, studio mark, aircraft likeness and photographs are not reused. The PARALLAX mark, the fictional aircraft and all labels are original.
3. **Map every element to PARALLAX scope** ([Master PRD](../PARALLAX-Master-PRD.md) §1 scope boundary). Video elements that represent flight command, live tracking, patrol/waypoint planning, surveillance payloads or "take control" are re-purposed as civilian record, survey and maintenance equivalents (table below), not reproduced.

## Evidence table

Pixel samples come from frames extracted at 2 s intervals (`docs/reference-frames/`). Values are from compressed video, so ±4 per channel.

| Ref · time | Visible element | Observed behavior | Sample | Adopted as |
|---|---|---|---|---|
| A 0 s | Left rail, 94 px, pure black, icon over 12 px label, hairline separators | Active item on raised rounded tile | rail `#000000`, active `#373536` | `--rail-bg`, `--surface-interactive` |
| A 0 s | Floating panels over imagery | Translucent graphite with backdrop blur, 10 px radius | panel `#323235` over map | `--surface-panel` rgba(46,46,48,.78) + blur 18 px |
| A 0 s | List row tiles inside panels | Lighter tile, 6 px radius, 44 px tall | `#4F4C4D` / `#3E3E3E` | `--surface-raised` |
| A 0 s | Status dot "On Patrol" | 8 px square-ish dot, lime green | `#A9CA69` | `--status-success-dot` |
| A 0 s | Status "Offline", alert dot | Orange | `#FC8646` | `--accent-alert` |
| A 0 s | Selected card glow | Orange-brown radial glow from bottom | `#68371F` | `.px-panel--glow` |
| A 0 s | Alert row | Orange gradient fill + 1 px orange border | `#945730` | `.px-row--alert` |
| A 0 s | Tab "ALL" active | Light grey filled pill, dark text | `#BCBCBC` | segmented tabs (neutral variant) |
| A 0 s | 2D/3D toggle | Black container, active = orange-brown fill | `#5F3B3B`→`#8A4B2E` | segmented tabs (accent variant) |
| A 0 s | Launch-site ring | Teal ring, curved label band, center button | `#AFEADA`, `#83A69D` | `--ring-teal` |
| A 8 s | Patrol rings | Orange glowing ring, curved label, arrowheads, count badge, WP chip | `#C16A22` / `#F26B2A` | `--ring-orange` |
| A 8 s | Green ring | Pale green ring with chip | `#9FE3A2` | `--ring-green` |
| A 8 s | Map controls | Compass rose + vertical button stack, 36 px | — | `MapControls`, `Compass` |
| A 8 s | Asset cards | 130×150 cards, ID, status chip, render, %, signal bars | `#23292C` | `AssetCard` |
| A 12 s | KPI tiles | Label + value + green spark bars or orange line spark | green `#7FD36E`, orange `#F26B2A` | `KpiTile`, `Sparkline`, `SparkBars` |
| B 0 s | Top bar | Label 11 px uppercase muted over 15 px value; green outlined chips; mini bar visual | chip `#5E815C` / text `#A6E4A5` | `TopBarItem`, `Chip` |
| B 0 s | System readiness | 10 segments, glowing green, remaining grey | `#AFD6B7` | `SegmentMeter` |
| B 0 s | Status list | Dot + uppercase label + right status NOMINAL (green) / WARN (orange), hairline dividers | `#BF6852` | `StatusList` |
| B 0 s / 12 s | Bar chart | Dotted grid, striped green fill with bright top edge, value inside bar | `#B2EDB0` | `StripedBarChart` |
| B 0 s | View tabs | "3D VIEW" active orange outline + orange tint; others dark grey | `#885955` | `SegmentedTabs` (outline) |
| B 0 s | Airframe | White wireframe, emissive green component, green node points | `#7DFF9E` glow | `TwinViewer` |
| B 0 s | Battery module card | 36 px green metric, 2×2 stat grid, component render | `#9FE3A2` | `ModuleCard` |
| B 0 s | Engine histogram | Bars graded green→amber→red by value | `#B49D34`, `#9D6351` | `HeatBars` |
| B 4 s | Selected card | Title 28 px semibold, subtitle, status chip outlined orange, render on spotlight | — | twin header card |

Typography matches Inter (UI) at weights 400/500/600, uppercase section labels at 13–14 px with +0.02 em tracking. That matches the PRD type choice, so no change.

## Token changes from the PRD proposal

The PRD proposed green-tinted graphite. The reference uses **neutral graphite** and a **two-accent system**: green for nominal/published/selection and **orange for active choice, alerts and attention**. Amended dark tokens live in `packages/ui/tokens.css`; the light theme keeps PRD values. Contrast checks run in `packages/ui/scripts/contrast.mjs`.

## Element mapping to PARALLAX scope

| Video element | PARALLAX element | Requirement |
|---|---|---|
| Mission / aircraft / phase / autopilot top bar | Organization / fleet / project / revision / data as-of | P01, P12 |
| Selected drone card | Selected aircraft (registry record, next inspection, certificate expiry) | P02 |
| Fleet list (speed, altitude, patrol status) | Fleet list (model, airframe hours, lifecycle status) | P02 |
| Platform health tiles | Record health (inspections, documents, certificates, surveys) | P07, P09 |
| Event log (alerts, missions) | Activity log (alerts, records, info) | P07, P08 |
| Area-of-patrol / launch-site rings, flight-path arrows | Study-area rings (review pending / published / selected) and acquisition-comparison links | P01, P04, P05 |
| FPV camera with speed/altitude tapes | Acquisition preview with elevation and slope scales, point-value crosshair | P05 |
| Range rings / sectors / flight paths legend | Coverage rings / study areas / comparison links / facilities layer toggles | P01 |
| Selected drone + "Take control", "View feed" | Not reproduced; replaced by "Open record" and "Open twin" | Scope §1 |
| Airframe system status, payload status (EO/IR, laser) | Configuration status, inspection coverage by zone | P03, P07 |
| Telemetry bandwidth, link security | Recorded utilization history, documentation status | P06, P09 |
| Battery module, motor, engine status | Selected component record, propulsion unit, recorded test-cell temperature log | P03, P07 |

## Consequences

- Visual values are now evidence-based for dark theme. The light theme remains a proposal (videos show no light UI).
- Motion: videos show camera fly-ins and panel tilts that are marketing choreography, not product interaction. The PRD motion budget (100/160/220/280 ms) is kept; no automatic camera motion.

## Addendum: contrast adjustments

The first token pass failed 5 pairs over bright imagery in `packages/ui/scripts/contrast.mjs`. Changes:

- muted text `#9A9A9B` → `#B0B0B1`
- alert text and dots `#FC8646` → `#FF9255` (the sampled ring orange `#F26B2A` stays as `--accent-alert-strong` for fills and rings)
- panel opacity .78 → .86

All dark and light pairs now pass WCAG AA (4.5:1 text, 3:1 non-text).
