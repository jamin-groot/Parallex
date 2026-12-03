"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, StyleSpecification } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { RingAnnotation, type RingTone } from "@parallax/ui";
import type { StudyArea } from "@parallax/fixtures";

/**
 * MapLibre adapter (Visual PRD §7 "Renderer and authoring contracts"):
 * consumes authorized layers + selection, emits ready / viewport / failure events, owns disposal.
 */

export const USGS_IMAGERY = "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}";
export const baseStyle: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster",
      tiles: [USGS_IMAGERY],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Imagery: USGS The National Map (public domain)",
    },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#0b0c0c" } },
    { id: "imagery", type: "raster", source: "imagery", paint: { "raster-brightness-max": 0.5, "raster-saturation": -0.3, "raster-contrast": 0.1 } },
  ],
};

export interface Viewport { bearing: number; pitch: number; zoom: number }
export interface MapHandle { zoomIn(): void; zoomOut(): void; resetNorth(): void; flyTo(c: [number, number]): void; setPitch(p: number): void; home(): void }

export interface LayerVisibility { areas: boolean; links: boolean; coverage: boolean; labels: boolean }

interface Props {
  areas: StudyArea[];
  links: Array<{ from: string; to: [number, number]; tone: RingTone }>;
  selectedArea: string | null;
  visibility: LayerVisibility;
  home: { center: [number, number]; zoom: number };
  /** Screen insets covered by floating panels, so the camera centers in the visible gap. */
  padding: { top: number; left: number; right: number; bottom: number };
  onSelectArea: (id: string) => void;
  onOpenArea: (id: string) => void;
  onViewport: (v: Viewport) => void;
  onReady: (h: MapHandle) => void;
  onBasemapError: (msg: string | null) => void;
}

interface Frame {
  rings: Array<{ a: StudyArea; x: number; y: number; r: number }>;
  arrows: Array<{ key: string; tone: RingTone; x1: number; y1: number; x2: number; y2: number }>;
}

const toneOf = (a: StudyArea): RingTone => (a.state === "review" ? "orange" : a.state === "published" ? "green" : "teal");
export const metersPerPixel = (lat: number, zoom: number) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

export function WorkspaceMap({ areas, links, selectedArea, visibility, home, padding, onSelectArea, onOpenArea, onViewport, onReady, onBasemapError }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [glError, setGlError] = useState<string | null>(null);
  const [frame, setFrame] = useState<Frame>({ rings: [], arrows: [] });
  const cb = useRef({ onViewport, onReady, onBasemapError });
  const data = useRef({ areas, links });
  const padRef = useRef(padding);
  const { top: pt, left: pl, right: pr, bottom: pb } = padding;
  useEffect(() => {
    padRef.current = { top: pt, left: pl, right: pr, bottom: pb };
    mapRef.current?.easeTo({ padding: padRef.current, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220 });
  }, [pt, pl, pr, pb]);
  useEffect(() => {
    cb.current = { onViewport, onReady, onBasemapError };
  });

  /* Project study areas into screen space; runs on camera change and when data changes. */
  const recompute = useCallback(() => {
    const m = mapRef.current;
    if (!m) return;
    const rings = data.current.areas.map((a) => {
      const p = m.project(a.center);
      const r = a.radiusM / metersPerPixel(a.center[1], m.getZoom());
      return { a, x: p.x, y: p.y, r: Math.max(34, Math.min(r, 220)) };
    });
    const arrows = data.current.links.flatMap((l) => {
      const src = rings.find((p) => p.a.id === l.from);
      if (!src) return [];
      const to = m.project(l.to);
      const ang = Math.atan2(to.y - src.y, to.x - src.x);
      return [{ key: l.from, tone: l.tone, x1: src.x + Math.cos(ang) * src.r * 0.98, y1: src.y + Math.sin(ang) * src.r * 0.98, x2: to.x, y2: to.y }];
    });
    setFrame({ rings, arrows });
  }, []);

  useEffect(() => {
    data.current = { areas, links };
    recompute();
  }, [areas, links, recompute]);

  useEffect(() => {
    let disposed = false;
    let map: MlMap | null = null;
    let tileErrors = 0;
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !el.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      try {
        map = new ml.Map({
          container: el.current,
          style: baseStyle,
          center: home.center,
          zoom: home.zoom,
          attributionControl: { compact: false },
          dragRotate: true,
          keyboard: true,
          fadeDuration: 0,
        });
        map.jumpTo({ center: home.center, zoom: home.zoom, padding: padRef.current });
      } catch (e) {
        setGlError(e instanceof Error ? e.message : "WebGL unavailable");
        return;
      }
      mapRef.current = map;
      const m = map;
      const sync = () => {
        recompute();
        cb.current.onViewport({ bearing: m.getBearing(), pitch: m.getPitch(), zoom: m.getZoom() });
      };
      m.on("move", sync);
      m.on("load", () => {
        sync();
        cb.current.onReady({
          zoomIn: () => m.zoomIn(),
          zoomOut: () => m.zoomOut(),
          resetNorth: () => m.resetNorthPitch(),
          flyTo: (c) => m.easeTo({ center: c, zoom: Math.max(m.getZoom(), 15.4), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280 }),
          setPitch: (p) => m.easeTo({ pitch: p, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280 }),
          home: () => m.jumpTo({ center: home.center, zoom: home.zoom, bearing: 0, pitch: 0, padding: padRef.current }),
        });
      });
      m.on("error", (e) => {
        const src = (e as unknown as { sourceId?: string }).sourceId;
        if (src === "imagery") {
          tileErrors++;
          if (tileErrors > 6) cb.current.onBasemapError("Basemap imagery could not be loaded. Study areas, lists and legend remain available.");
        }
      });
      m.on("sourcedata", (e) => {
        if (e.sourceId === "imagery" && e.isSourceLoaded) {
          tileErrors = 0;
          cb.current.onBasemapError(null);
        }
      });
      m.getCanvas().addEventListener("webglcontextlost", () => setGlError("The map's graphics context was lost."));
    })();
    return () => {
      disposed = true;
      mapRef.current = null;
      map?.remove();
    };
  }, [home.center, home.zoom, recompute]);

  const reload = useCallback(() => location.reload(), []);

  return (
    <div className="map">
      <a href="#after-map" className="skip-link">Skip map</a>
      <div ref={el} className="map__canvas" role="region" aria-label="Workspace map. Study areas are also listed in the activity and legend panels." />
      {glError && (
        <div className="map__fallback" role="alert">
          <p>{glError} Lists, legend and records stay available.</p>
          <button type="button" className="px-btn px-btn--secondary" onClick={reload}>Reload viewer</button>
        </div>
      )}
      <div className="map__overlay" aria-hidden={!visibility.areas}>
        {visibility.links && (
          <svg className="map__links" aria-hidden="true">
            <defs>
              {(["orange", "teal", "green"] as const).map((t) => (
                <marker key={t} id={`arrow-${t}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={`var(--ring-${t})`} />
                </marker>
              ))}
            </defs>
            {frame.arrows.map((l) => (
              <line key={l.key} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={`var(--ring-${l.tone})`} strokeWidth={2} markerEnd={`url(#arrow-${l.tone})`} />
            ))}
          </svg>
        )}
        {visibility.areas &&
          frame.rings.map(({ a, x, y, r }) => (
            <RingAnnotation
              key={a.id}
              x={x}
              y={y}
              radius={r}
              tone={toneOf(a)}
              title={visibility.labels ? a.code : ""}
              bandLabel={a.state === "review" ? "In review" : a.state === "published" ? "Published" : "Survey base"}
              chip={a.chip || undefined}
              count={a.findings || undefined}
              selected={selectedArea === a.id}
              outerRing={visibility.coverage && a.state === "selected"}
              onSelect={() => onSelectArea(a.id)}
              onOpen={() => onOpenArea(a.id)}
            />
          ))}
      </div>
      <span id="after-map" tabIndex={-1} />
    </div>
  );
}
