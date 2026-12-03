# PARALLAX Visual and Design Implementation PRD

Version 1.0 · 3 December 2026 · Proposed design baseline  
Companion specification [Master Product PRD](PARALLAX-Master-PRD.md)

## 1. Evidence and design decisions

| Evidence | Verified observation | Design implication |
|---|---|---|
| Recovered prior conversation text | The earlier direction describes dark GIS and graphite/green technical references, a map-first home, interactive aircraft inspection, survey comparison and an analytical workspace. These descriptions include image-search prompts and concepts. | Use restrained dark chrome, a legible spatial canvas and persistent object context as the starting direction. |
| User's prior image | The accessible chat returned text messages and search prompts, with no uploaded image payload or link. The current workspace contains no media files. | The palette, spacing, type, layout and iconography below are proposals. |
| First and second MP4 references | The accessible chat and current workspace provided no playable video or downloadable media. | Cursor behavior, camera choreography, timing and transitions below are proposals. |

When the original media becomes available, create an evidence table with file name, timestamp/frame, visible element, observed behavior, approximate pixel/color sample and observable limits. Review first, midpoint and end frames plus interaction cuts, then compare the evidence against each proposed token and pattern. Record adopted changes and validate contrast before replacing any token. Reuse design principles in an original interface.

## 2. Art direction and hierarchy

PARALLAX should feel like technical documentation that opens into geographic and physical context. Main surfaces use graphite; quiet green marks selection and the primary action. Imagery, elevation ramps and model materials carry domain color. Keep document viewing neutral and provide a light chrome theme for daylight use. Keep text sparse in working tools and reserve explanatory content for first use, file requirements, warnings and recovery.

Use real licensed civilian imagery and source attributions in map and survey surfaces. Use authored fictional aircraft renders and GLB models whose component layout matches the fixture documentation. Design icon labels with users' verbs, such as **Isolate component**, **Reset view**, **Show layer**, and **Save comparison**. Prefer ordinary labeled controls for consequential and context-dependent actions. Never rely on a decorative icon, hue or animation to communicate status.

## 3. Design tokens

Create tokens in `packages/ui/tokens.css` as semantic custom properties under a theme attribute. Maintain primitive values behind the semantic aliases. Every status uses an icon or shape, a label, and appropriate live announcement where relevant. Colors are proposed starting values. CI should verify foreground/background pairs, and designers should review the varying luminance of terrain and model backgrounds using opaque UI surfaces.

| CSS role | Dark | Light | Usage |
|---|---|---|---|
| `--surface-canvas` | #101513 | #F1F4F2 | Page background and canvas loading |
| `--surface-panel` | #181F1B | #FFFFFF | Navigation, inspectors and controls |
| `--surface-raised` | #222C25 | #E7EEE9 | Cards, menus and sticky headers |
| `--surface-interactive` | #304136 | #DCE8DF | Hover and selected backgrounds with explicit labels |
| `--border-subtle` | #3B4840 | #CFD8D2 | Decorative separation |
| `--border-control` | #72837A | #596D60 | Inputs and actionable boundaries |
| `--text-primary` | #E8F1EA | #15221A | Headings, body and labels |
| `--text-muted` | #A6B8AB | #455850 | Secondary metadata |
| `--accent` | #91E3B2 | #17633F | Active indicator, primary fill or links |
| `--on-accent` | #102019 | #FFFFFF | Text on primary fill |
| `--focus` | #A5D3FF | #095AA1 | 2 px focus ring with 2 px offset |
| `--status-warning` | #FFD082 | #754A00 | Validation and limits |
| `--status-error` | #FFADA7 | #9C2626 | Failure and destructive intent |
| `--status-info` | #A5D3FF | #165487 | Information and asynchronous work |
| `--status-success` | #A8E6B5 | #17633F | Published and complete |
| `--overlay-backdrop` | rgba(0,0,0,.65) | rgba(16,25,19,.45) | Modal scrim |

- **Type.** Self-host Inter for UI and IBM Plex Mono for technical identifiers, coordinates, tabular values and code, subject to license verification. Use system fallbacks. Scale 12/16 metadata, 13/18 small control labels, 14/20 standard control text, 16/24 reading text, 20/28 section headings, 28/36 page headings and 36/44 display metrics (px). Use weights 400, 500 and 600. Use tabular numerals in tables and comparison metrics. Scale with rem and browser preferences.
- **Spacing.** Use 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64 px. Standard fields and buttons are 40 px high, compact table rows 40 px, default rows 48 px and top bar 56 px. On touch make primary controls at least 44×44 CSS px. Meet WCAG 2.2 target-size and spacing requirements for all interactive controls.
- **Shape and elevation.** 1 px borders, 4 px for concise controls, 8 px for panels, 12 px for modal and drawer inner corners. Reserve shadow for raised content (0 8px 24px rgba(0,0,0,.28)). Use opaque overlays on imagery. Layering order is canvas, control overlays, sticky chrome, menus, drawers and modals. Render menus through portals and test clipping.
- **Icons.** Use a consistent 16/20/24 px outline family with 1.75 px stroke. Selected icons may add fill. Use appropriate accessible names and hide decorative SVGs from assistive technology.
- **Motion.** 100 ms for hover/press, 160 ms for menus and feedback, 220 ms for panel reveals, and 280 ms for explicit canvas recenter where supported. Enter easing cubic-bezier(.2,.8,.2,1). Reduced motion uses immediate state changes, no parallax, no automatic orbit or camera fly-to, and opacity changes only if they preserve clarity.

## 4. Application frame and navigation

Top bar holds the organization switcher, current breadcrumb, search, background jobs and account controls. Primary navigation groups Workspace, Aircraft, Surveys, Engineering, Maintenance, Safety, Analytics, Reports and Administration. Collaboration lives in context and in an assigned-work inbox. Assistant appears as a labeled contextual drawer with scope visible and has a route fallback on small screens.

Use routable tenant, project, asset and revision context, for example `/org/{org}/aircraft/{asset}/twin?revision={id}&component={id}`. Store shareable filters and selected IDs in the URL. Store confidential camera state and saved layer configurations in authorized server-side views. Keep transient hover, gesture and drag state local. Scope preferences per user and tenant. Back navigation restores filter, scroll and selection. Changing tenant cancels requests, unmounts renderers and clears cached state before the new organization loads.

Desktop workspace geometry:

| Region | Default | Behavior |
|---|---|---|
| Primary rail | 72 px compact, 216 px expanded | User preference. Names accessible when compact. Skip directly to content. |
| Workspace top bar | 56 px | Tenant switcher, breadcrumbs, global search and jobs. |
| Layer or component browser | 288 px | Resize 240–360 px with keyboard-capable splitter; collapsible. |
| Main canvas or content | Fluid | Minimum 480 px workspace where three columns fit. Keep toolbars off critical attribution. |
| Inspector | 320 px | Resize 280–420 px. Below desktop width, use an overlay/drawer with focus restoration. |
| Timeline or comparison tray | 96–160 px when open | Collapsed on initial generic map; expanded in dedicated comparison. |

At ≥1440 px support navigation, browser, canvas and inspector concurrently. At 1024–1439 px default to compact navigation and one fixed side panel with the other as an overlay. At 768–1023 px use one persistent canvas toolbar and mutually exclusive sheets for layers and inspector. Below 768 px use an accessible navigation drawer, stacked content and one sheet at a time. Preserve key workflows at 320 CSS px or 400% zoom. Provide labeled table scroll regions when a real data table requires two dimensions. Hide no essential actions behind hover, pinch or drag.

## 5. Screen and workflow specification

| Route / product IDs | Layout and primary interactions | Complete-state details |
|---|---|---|
| Workspace / P01 | Map with left layer browser (visibility, order, opacity, metadata), compact controls (home, zoom, orientation, terrain/globe), inspector on selection, saved views menu and date tray. Canvas and list share object selection. | No layers shows **Add a published layer** when allowed. Temporary tile failure retains successful layers and offers **Retry layer**. Basemap failure preserves survey list, legend and study extents. |
| Aircraft registry / P02 | Search, facet filters, saved views, column controls, bulk selection and cursor-paged table. Primary **Register aircraft** opens a routable form. Use tabs for overview, twin, engineering, records, surveys and activity. | Display filter chips and result count scoped to grants. On ambiguous duplicate, show verification fields. Import preview shows valid/invalid rows and downloadable errors. If bulk selection includes hidden pages, describe the exact selection and count before commit. |
| Twin and systems / P03 | Component tree left, model viewer center, inspector right. View toolbar has material mode, camera presets, isolate, explode, section and reset. Source documents link to anchored revisions. Systems tree switches to an equivalent list for keyboard users. | Provide thumbnail, model metadata and systems browsing during load or WebGL failure. Disable view modes with an explanation if no manifest support. Unsaved annotations require save/discard choice. |
| Survey library and project / P04 | Project overview, datasets table, import wizard, review queue and activity. Wizard steps select files → enter or verify metadata → review validation → publish or submit. Background job drawer links into the specific import. | Use progressive per-file status, bytes and phase, clear CRS and datum errors and explicit cancel/retry. Failed derivatives link to safe logs and preserve usable versions. |
| Survey comparison / P05 | Map or 3D view with paired dataset selectors, legends, comparison controls, and measurement panel. Side-by-side view synchronizes camera by default, with an unlink action and visible source labeling. Provide swipe, toggled A/B and equivalent tabular outputs. | Swipe handle works with arrow keys and step buttons. Disable difference if transforms, date or overlap checks fail. Show no-data as labeled stipple plus legend. Stale outputs display inputs with an option to recompute. |
| Engineering and records / P06–P08 | Filterable lists with revision, review and status. Document detail offers reader, metadata, version history, anchored comments and audit. Inspection and safety detail includes actions, evidence and timeline. Return for changes requires a reason. | Distinguish system processing from document approval. A locked revision offers authorized new-draft flow. Show version conflict and preserve the author's local edits. On access loss, close cached previews and return to a safe route. |
| Search and analytics / P09 | Global search dialog and full results route. Filters by object type and date; each hit shows exact revision when available. Analytics dashboards compose ranked bars, line/timeline, KPI cards and tables with drill-through and source/freshness metadata. | No-result messages adapt to filters, while restricted documents remain undisclosed. Provide an accessible table beside rich charts. Partial aggregation is labeled with freshness and missing sources. |
| Reports / P10 | Table of reports and schedules, section editor, selected evidence list, preview and immutable published edition. Recipient preview, timezone and next runs precede schedule confirmation. | Snapshot links lead to exact authorized versions. A failed or skipped send shows recipient outcome to an entitled operator. Export progress includes a download action and an expiry date. |
| Assistant / P11 | Context chip, question composer, streamed answer, citation rail, stop generation and retry. Cite source version, page or section with a keyboard-focusable action. Allow adding a draft excerpt to an authorized report. | Show scope, unavailable evidence, conflicting evidence, quota and provider failures. Preserve typed text on failure. Avoid announcing each streamed token; announce completion and errors politely. |
| Administration / P12–P13 | Membership, groups, grants, sign-in, integrations and governance tabs. Grant editor shows scope, affected users and effective permission preview. API keys are copy-on-create, with visible expiry and revoke actions. | Confirm scope and consequence for high-impact edits. Accessible audit links show before/after diffs for authorized users. Make revoked, failed, reconnect required and retry scheduled visually distinct. |

### Canvas and model interactions

- **Shared selection.** Mouse, keyboard or touch selection picks a stable resource ID. Update the spatial highlight, row/tree and inspector together. Hover is transient and never activates selection. Escape clears selection or exits the active tool before closing surrounding panels. Deep links restore selection after permissions and data resolve.
- **Map controls.** Add layer toggles with stale/loading/error badges and textual legends. Reorder through drag plus Move up and Move down. Provide zoom, pan, reset bearing and zoom to selected feature as labeled controls. Keep color scales and attribution visible in screenshot/export. Distinguish selected, hover, disabled and unavailable features with patterns or outlines.
- **Geospatial comparison.** Use a shared camera state in the common coordinate representation. Update the second renderer without creating feedback loops. Present date, units, scale and method under each viewport. Make swipe divider operable by arrow keys and expose visible numeric A/B control; on phones use labeled A/B switch or stacked maps. Provide comparison table and downloadable measurement evidence.
- **3D twin.** Orbit is user initiated. Use drag for orbit, a labeled mode or secondary drag for pan, and zoom controls plus pinch or wheel when the canvas owns focus. Support named views (front, rear, left, right, top, isometric), reset, fit selection and keyboard equivalents. Keeping selection through mode changes is the default. Use selection outline and tree state, with an accessible announcement containing component name. Section plane uses labeled axis and value inputs. Exploded view uses authored transforms from the manifest with a 0–100% slider and numeric input. Reset restores baseline transforms.
- **Annotations.** Store revision, stable component ID and node-local position for twins. Store version, CRS and coordinate for surveys. Selecting an existing point opens annotation details. Allow placement by selecting a component or entering coordinates without drag. When anchor migration is uncertain, retain original revision and require explicit remapping.
- **Canvas focus.** Provide **Skip map** and **Skip 3D viewer** links and a focusable adjacent controls group. Keep consent to keyboard interaction explicit. A user can leave with Tab. Visible legends, selected metadata, coordinate search, tabular data, source links and model tree are part of the regular DOM. Context loss offers **Reload viewer**, followed by a usable fallback if recovery fails.

## 6. Component and state inventory

Build primitives first. Document semantic HTML, props, content limits, shortcuts, theme pairs and focus behavior in Storybook. Compose components with the same tokens in app screens.

| Component | Required variants and behavior |
|---|---|
| Button, icon button, link | Primary, quiet, secondary, danger, loading, disabled with reason where meaningful, focus; tooltip supplements the accessible name. |
| Field, combobox, segmented control, slider | Label, hint, error, read-only, required, loading. Use native inputs where sufficient. Support keyboard selection and numeric alternatives for precision. |
| Data table, tree, results list | Sorting announcement, pagination or measured virtualization, stable focus, selection count, batch toolbar, empty and partial states. Use a native table for tabular display. Reserve grid semantics for interactive cell navigation with documented keyboard behavior. |
| Dialog, drawer, menu, popover | Dialog traps focus and restores it, modal title and description, Escape and close control. Non-modal inspector remains in normal tab order. Avoid covering focused content with sticky panels. |
| Status, message, toast, step progress | Text plus icon, progress value and background handoff. Use inline persistent errors for recovery, toasts for brief confirmations. Error summaries link to affected fields. |
| Layer row, timeline, legend, viewport controls | Loading, visible, hidden, disabled, partial, error. Layer attribution and precision notes. Timeline buttons and date fields supplement drag. |
| Model tree, model mode toolbar, citation card | Missing bindings, unavailable mode, pinned revision, unresolved annotation anchors, verified citation, unavailable source. |
| Chart and KPI panel | Loading, fresh, stale, empty and partial. Metric definition and units, accessible tabular alternative, comparable ranges, uncertainty and export. |
| File drop zone, task drawer, activity feed | Keyboard file input, per-file progress, paused, retryable, rejected, canceled, scanning and published. Preserve history and show natural next actions. |

Every screen has review stories for skeleton, fresh empty, filtered empty, populated, partial data, stale, offline, conflict, restricted, recoverable error, terminal error and high-volume content where relevant. Loading preserves layout. As each job progresses, show a human-readable phase such as **Checking coordinate reference**, alongside time and size when meaningful. Disabled or omitted actions use a consistent permissions strategy. Controls that represent legitimate future actions can show dependency explanations. Protected entities and actions avoid leaking associated resource names.

## 7. Implementation choices and compatibility

| Concern | Recommended implementation and constraints |
|---|---|
| Routed UI | Next.js App Router with React and TypeScript. Use ordinary server-rendered page skeleton and browser-only lazy boundaries for maps and GL. Wrap renderer lifecycle behind thin adapters that own event subscription, resize and disposal. [Next.js App Router](https://nextjs.org/docs/app) |
| 2D spatial | MapLibre GL JS for operational 2D maps, vector/raster tiles and optional raster DEM hillshade or terrain. Add deck.gl only for a measured high-volume overlay requirement. Verify compatible stable versions and chosen interleaving mode in a fixture and retain MapLibre-only fallback for basic layers. [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/), [deck.gl MapLibre integration](https://deck.gl/docs/developer-guide/base-maps/using-with-maplibre) |
| Globe and survey 3D | CesiumJS owns the dedicated globe, georeferenced terrain and streamed 3D Tiles. Its protected tile adapter authorizes child tile requests and range reads. Use the same semantic selection and layer contract as MapLibre. Destroy the inactive canvas on mode changes, cap screen-space and request budgets. [Cesium3DTileset API](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html) |
| Aircraft model viewer | React Three Fiber and Three.js GLTFLoader with optional compatible compression decoders. Start with React 19 and the compatible Fiber 9 major pairing if the chosen Next.js release supports it. Author Blender assets, validate GLB offline, meter scale, stable node bindings, thumbnails and per-mode metadata. Use on-demand rendering for idle scenes and release resources on route or tenant change. [React Three Fiber installation](https://r3f.docs.pmnd.rs/getting-started/installation), [Three.js docs](https://threejs.org/docs/) |
| Interface and state | CSS custom properties and Radix primitives for accessible overlays. TanStack Query for browser server state, URL for shareable state and React local state for transient tools. Add a small scoped store only when a canvas needs high-frequency synchronized interaction. CSS transitions cover routine motion. Add Motion only when a complex interaction requires it and reduced-motion behavior is demonstrated. [TanStack Query overview](https://tanstack.com/query/latest/docs/framework/react/overview) |
| UI verification | Storybook catalog plus interaction and accessibility tests. Playwright for end-to-end, screenshot comparisons and axe scans. Use real-browser visual/performance fixtures for WebGL; also exercise fallback behavior where GPU features are absent. [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing), [Playwright accessibility tests](https://playwright.dev/docs/accessibility-testing) |

Pin compatible releases in the lockfile after a clean browser build, including renderer worker URLs, Cesium static assets and glTF decoder asset hosting. Validate production CSP and routes for asset loading. Record dependency licensing, including tile provider attribution, imagery redistribution, fonts and fictional models. The documented API checks support selection of responsibilities. The actual combined stack needs a compatibility spike with the target browser matrix.

### Renderer and authoring contracts

Each canvas adapter consumes authorized layers/assets, selected resource ID, viewport and tool state. It emits ready, selection, viewport change, lost context, partial failure and dispose events. State updates reconcile by origin to prevent repeated synchronization. Scope callbacks to one adapter instance and reject stale events after unmount. Deliver robust WebGL context handling on device rotation, hidden tabs and organization switch.

The aircraft manifest stores units, up axis after import normalization, model revision, GLB digest, camera presets, node bindings, optional exploded transforms and preview layers. Validate unique IDs, nonexistent node references, transforms, resource sizes and external URIs. Ordinary users can add qualifying models through documented UI workflows. On a link mismatch, present a diagnosable model validation issue. Use a low-detail selection-ready model first, keep advanced textures behind budget and allow thumbnail plus component tree for low-capability devices.

Charts use a reviewed palette independent of product status colors. Apply sequential ramps for elevation/intensity, diverging ramps with a clearly marked midpoint for signed change, and distinguish categorical lines by symbol and shape. Provide units, no-data pattern, uncertainty, baseline, range and capture date. Display data time and processing time separately. Accessible data tables offer the same series and drill-through.

## 8. Visual acceptance checklist

- **V01 Frame and responsive.** Run 1440×900, 1280×800, 1024×768, 768×1024 and 390×844 screenshots. Validate 320 CSS px reflow and 200%/400% zoom cases. Check real touch and keyboard panel resizing, navigation, attribution and focus.
- **V02 Registry.** Create and edit three distinct fictional aircraft models using the normal UI. Reload to verify persistence and deep-link selection. Sorting, query filters, duplication validation, errors and bulk preview behave in the full journey.
- **V03 Twin.** Two unrelated GLBs support the same viewer. Select component by tree and canvas, open documents, switch modes, exit isolate, use numeric section/explode inputs, and verify revision pinning. Force context loss and verify fallback.
- **V04 Survey.** Pause and resume a fixture import, resolve validation, publish, toggle layers, compare time slices and measure with known outputs. Exercise native renderers and matching DOM alternatives. Verify a failed tile leaves controls and data available.
- **V05 Evidence.** From a chart or answer, open the exact scoped record. Review reports at print size. PDF/HTML preserve title, reading order, page labels, units, captions, attribution and text alternatives. Keyboard can reach and verify each citation.
- **V06 Accessibility.** Meet text and significant non-text contrast, focus visibility and target size. Test NVDA with Firefox and VoiceOver with Safari for search, registry, map alternatives, model tree, ingest, report and assistant. Test reduced motion, forced color, keyboard completion, polite status and meaningful focus return.
- **V07 Security and completeness.** Cross-tenant deep links, back navigation, thumbnails, data labels, tile URLs, search and assistant all pass the master permission checks. Every visible control acts on the persistent feature, or communicates a relevant disabled state. Run empty, error, stale, variable-length text, large enterprise record counts and expired session fixtures.
- **V08 Design review.** Verify token-only semantic color use, typography, selected states, animation timings, both themes and responsive placement against Storybook. Compare approved screenshot baselines with deterministic timestamps/cameras and review deliberate diffs. Record which visual decisions remain proposed pending access to the source media.

## 9. Agent delivery sequence

1. Read the master PRD and register requirement IDs on implementation tasks. Establish routing, scopes, token files, type ramp and seeded data before detailed screens.
2. Build the common shell, base controls, complete state stories and accessibility patterns. Validate browser and viewport support early.
3. Build registry and record routes through real APIs. Scaffold separate renderer adapters against licensed local fixtures. Verify lifecycles, camera and selection synchronization before adding elaborate visuals.
4. Wire survey ingest, comparison, reports and assistant to persistent workflows and evidence. Exercise role changes and revoked links during rendering.
5. Run component, accessibility, browser, load and security gates. Record measured results, uncovered cases and evidence links. Document new provider assumptions and UI changes in decisions rather than changing the PRDs silently.
