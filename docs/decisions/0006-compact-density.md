# 0006 Compact density

Status: accepted · 2026-12-03

## Context

The type scale and chrome were sized from the 1920 px reference frames. On laptop-sized windows (about 1200–1440 px wide) text, panels and the rail took too much room, and reviewers found the screens oversized.

## Decision

Use one compact scale everywhere, set in the shared tokens rather than per page.

- Text tokens drop one step. Token names keep the reference sizes so existing usages stay valid; the values are smaller:

  | Token | Before | Now |
  |---|---|---|
  | `--text-11` | 11 px | 10 px |
  | `--text-12` | 12 px | 11 px |
  | `--text-13` | 13 px | 12 px |
  | `--text-14` (body) | 14 px | 13 px |
  | `--text-16` | 16 px | 14 px |
  | `--text-20` | 20 px | 17 px |
  | `--text-28` | 28 px | 22 px |
  | `--text-36` | 36 px | 28 px |

- Geometry:
  - Rail width 94 → 76 px.
  - Top bar height 72 → 56 px.
  - Row height 44 → 36 px.
  - Control height 36 → 32 px.
  - Icon buttons 44 → 36 px.
- Panels and tables:
  - Panel and table cell padding are tighter.
  - The left map panel is 456 → 392 px wide.
  - The Operations right panel is 420 → 360 px wide (320 px below 1440 px).
  - The digital-twin side columns are 380 → 320 px wide.
- Hard-coded pixel font sizes in page styles now use tokens, so they follow the scale.

## Consequences

- Text is still in rem, so browser zoom and user font-size settings still scale it (WCAG 1.4.4).
- The smallest text stays at 10 px or larger, apart from chart tick labels, which were already 9–10 px.
- Controls stay at 32–36 px, above the 24 px target-size minimum (WCAG 2.5.8).
- If a roomier mode is wanted later, it can be a second set of token values rather than per-component changes.

## Addendum: responsive layout

Checked with a script that loads all 17 pages at 1440, 1180, 820 and 390 px wide. It measures:

- horizontal overflow,
- text clipped by its container,
- map panels overlapping each other.

The script was run before and after the fixes, plus a visual check of the Map, Operations, Aircraft, twin and Surveys pages.

- **Top bar:** keeps one row at every width. Its items scroll sideways instead of wrapping under the map panels.
- **Map and Operations, 1100 px and below:** the map sits under the top bar at a fixed height (56 vh, 48 vh on phones). The legend, panels, preview and aircraft cards flow below it in a grid. Map padding follows the layout (`useNarrow`).
- **Map, 1100–1439 px:** the comparison preview stays available (it used to be hidden). The aircraft cards step aside while it is open.
- **Map, all widths:** the legend sits beside the left panel. The cards scroll sideways rather than sliding under it.
- **Record tables:**
  - IDs, dates and chips stay on one line; only the second (title) column wraps.
  - Panels scroll sideways when a table is wider than the screen.
  - On phones the Map fleet list drops the revision column.
- **Twin page:** the hidden chart data table was widening the page by 19–71 px. Tables ignore `width: 1px`, so it is now wrapped in a hidden container.
- **Other fixes:**
  - Button labels never wrap.
  - The import stepper wraps to two rows on phones.
  - Health tiles go to two columns on phones.
- **Known limit:** markers and labels at the map's edge are clipped by the map itself, by design.
