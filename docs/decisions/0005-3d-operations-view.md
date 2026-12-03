# ADR 0005 · 3D operations view: Google Photorealistic 3D Tiles with a public-terrain fallback

Status: accepted · 3 December 2026 · Requirement links: ADR 0004, Visual PRD §5, Master PRD dependency rule

## Context

The product owner wants the operations console in real 3D, like Google Earth. Google Photorealistic 3D Tiles (Map Tiles API) need three things:

- an API key,
- a Google Cloud project with billing,
- on-screen attribution.

No key exists yet, so the view has to work without one.

## Decision

1. **One scene frame for both ground sources.** +Y is up, +Z is north, +X is west. The origin is on the ground at the scenario origin. This is the frame that `ReorientationPlugin` gives Google tiles. Flights, routes, look-ahead lines, conflicts and restriction volumes are drawn in this frame at their simulated altitude above the local ground (`lib/terrain.ts`).
2. **Google path, used when `GOOGLE_MAPS_API_KEY` is set on the server.**
   - Built with `3d-tiles-renderer` 0.5.4 (Apache-2.0, pinned exact). Its peer ranges cover three 0.187 and @react-three/fiber 9.
   - `GoogleCloudAuthPlugin` creates the session and uses Google's default root.
   - `ReorientationPlugin` places the origin at the ground's ellipsoid height: the DEM elevation plus a constant geoid offset of −35 m (EGM96 near the site).
   - `TilesAttributionOverlay` shows the tile copyrights, and a "Google Maps" mark stays on screen.

   These follow Google's Map Tiles policies:
   - The data attributions from each tile's `asset.copyright` are combined and shown.
   - Our 3D objects are overlays and are not derived from Google content.
   - Nothing is cached or stored by us.
3. **Fallback path, used with no key or when the Google root fails to load.** USGS The National Map imagery (public domain, z16) is draped on AWS Terrain Tiles elevation (Terrarium encoding, z15), on a 20 m mesh. Both sources send `Access-Control-Allow-Origin: *`. Offshore pixels carry seabed depths and no-data values down to −32768 m, so anything below sea level is drawn as the sea surface. The credit line names USGS imagery and USGS 3DEP via AWS Terrain Tiles.
4. **The 2D view stays the default.** 3D loads only on request (`?view=3d`) and runs in a separate dynamic chunk with no server rendering. Every alert and response is still in the side panels.

## Consequences

- **Not verified:** photorealistic rendering with a valid key. With an invalid key, Google's session request returns 400 and the view falls back to public terrain, as designed.
- **Not checked visually:** that the Google tiles sit correctly under the overlays (the axis convention and geoid offset).
- The browser receives the key, as Google's web examples do. Restrict the key to the app's HTTP referrers and to the Map Tiles API.
- Google bills per root session and per tile request after any free allowance. Check current Map Tiles API pricing before enabling it.
- Aircraft symbols are enlarged for legibility and are not to scale.
