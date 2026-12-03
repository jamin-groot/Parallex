"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap } from "maplibre-gl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { baseStyle, metersPerPixel } from "./WorkspaceMap";

export type Project = (ll: [number, number]) => { x: number; y: number };
export interface View { project: Project; bearing: number; mpp: number }
export interface OpsMapHandle { zoomIn(): void; zoomOut(): void; resetNorth(): void; home(): void; flyTo(c: [number, number]): void }

/** MapLibre base map with an SVG overlay that the console redraws every tick. */
export function OpsMap({ home, padding, onReady, onBearing, children, label }: {
  home: { center: [number, number]; zoom: number };
  padding: { top: number; left: number; right: number; bottom: number };
  onReady: (h: OpsMapHandle) => void;
  onBearing: (b: number) => void;
  children: (v: View) => ReactNode;
  label: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [glError, setGlError] = useState<string | null>(null);
  const cb = useRef({ onReady, onBearing, padding });
  useEffect(() => {
    cb.current = { onReady, onBearing, padding };
  });

  useEffect(() => {
    let disposed = false;
    let map: MlMap | null = null;
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !el.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      try {
        map = new ml.Map({ container: el.current, style: baseStyle, center: home.center, zoom: home.zoom, attributionControl: { compact: false }, fadeDuration: 0 });
        map.jumpTo({ center: home.center, zoom: home.zoom, padding: cb.current.padding });
      } catch (e) {
        setGlError(e instanceof Error ? e.message : "WebGL unavailable");
        return;
      }
      const m = map;
      const sync = () => {
        setView({ project: (ll) => m.project(ll), bearing: m.getBearing(), mpp: metersPerPixel(m.getCenter().lat, m.getZoom()) });
        cb.current.onBearing(m.getBearing());
      };
      m.on("move", sync);
      m.on("load", () => {
        sync();
        const quick = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280);
        cb.current.onReady({
          zoomIn: () => m.zoomIn(),
          zoomOut: () => m.zoomOut(),
          resetNorth: () => m.resetNorthPitch(),
          home: () => m.jumpTo({ center: home.center, zoom: home.zoom, bearing: 0, pitch: 0, padding: cb.current.padding }),
          flyTo: (c) => m.easeTo({ center: c, duration: quick() }),
        });
      });
      m.getCanvas().addEventListener("webglcontextlost", () => setGlError("The map's graphics context was lost."));
    })();
    return () => {
      disposed = true;
      map?.remove();
    };
  }, [home.center, home.zoom]);

  return (
    <div className="map">
      <a href="#after-map" className="skip-link">Skip map</a>
      <div ref={el} className="map__canvas" role="region" aria-label={label} />
      {glError && (
        <div className="map__fallback" role="alert">
          <p>{glError} Flights, alerts and responses stay available in the panels.</p>
          <button type="button" className="px-btn px-btn--secondary" onClick={() => location.reload()}>Reload viewer</button>
        </div>
      )}
      <div className="map__overlay">{view && children(view)}</div>
      <span id="after-map" tabIndex={-1} />
    </div>
  );
}
