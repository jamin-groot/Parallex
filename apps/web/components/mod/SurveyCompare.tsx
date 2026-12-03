"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, StyleSpecification } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { vincenty, validLonLat } from "@/lib/domain";

/**
 * Acquisition comparison (P05): two synchronized MapLibre views, the upper one clipped by a keyboard-operable
 * range control. Clicking the map places measurement points; the server recomputes the length on save.
 */
const TILE = (svc: string) => `https://basemap.nationalmap.gov/arcgis/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`;
const styleFor = (svc: string, attribution: string): StyleSpecification => ({
  version: 8,
  sources: {
    base: { type: "raster", tiles: [TILE(svc)], tileSize: 256, maxzoom: 16, attribution },
    line: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#0b0c0c" } },
    { id: "base", type: "raster", source: "base", paint: { "raster-brightness-max": 0.8, "raster-saturation": -0.2 } },
    { id: "line", type: "line", source: "line", paint: { "line-color": "#f26b2a", "line-width": 3 } },
    { id: "pts", type: "circle", source: "line", filter: ["==", "$type", "Point"], paint: { "circle-radius": 6, "circle-color": "#0b0c0c", "circle-stroke-color": "#ffb27f", "circle-stroke-width": 2 } },
  ],
});

type Pt = [number, number];

export function SurveyCompare({
  center, left, right, action, hidden,
}: {
  center: Pt;
  left: { svc: string; label: string };
  right: { svc: string; label: string };
  action: (fd: FormData) => Promise<void>;
  hidden: Record<string, string>;
}) {
  const leftEl = useRef<HTMLDivElement>(null);
  const rightEl = useRef<HTMLDivElement>(null);
  const maps = useRef<MlMap[]>([]);
  const [split, setSplit] = useState(50);
  const [failed, setFailed] = useState<string | null>(null);
  const [inputs, setInputs] = useState({ lon1: "", lat1: "", lon2: "", lat2: "" });

  const [cx, cy] = center;
  useEffect(() => {
    let disposed = false;
    const c: Pt = [cx, cy];
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !leftEl.current || !rightEl.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      try {
        const lower = new ml.Map({ container: rightEl.current, style: styleFor(right.svc, `${right.label}: USGS The National Map (public domain)`), center: c, zoom: 16, fadeDuration: 0, attributionControl: { compact: false } });
        const upper = new ml.Map({ container: leftEl.current, style: styleFor(left.svc, `${left.label}: USGS`), center: c, zoom: 16, interactive: false, fadeDuration: 0, attributionControl: false });
        lower.on("move", () => upper.jumpTo({ center: lower.getCenter(), zoom: lower.getZoom(), bearing: lower.getBearing(), pitch: lower.getPitch() }));
        lower.on("click", (e) => {
          const p: Pt = [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))];
          setInputs((s) => (!s.lon1 || s.lon2 ? { lon1: String(p[0]), lat1: String(p[1]), lon2: "", lat2: "" } : { ...s, lon2: String(p[0]), lat2: String(p[1]) }));
        });
        lower.on("error", (e) => { if (String(e.error?.message ?? "").includes("WebGL")) setFailed(e.error.message); });
        maps.current = [lower, upper];
      } catch (e) {
        setFailed(e instanceof Error ? e.message : "WebGL unavailable");
      }
    })();
    return () => { disposed = true; maps.current.forEach((m) => m.remove()); maps.current = []; };
  }, [cx, cy, left.svc, left.label, right.svc, right.label]);

  const a: Pt = [Number(inputs.lon1), Number(inputs.lat1)], b: Pt = [Number(inputs.lon2), Number(inputs.lat2)];
  const complete = inputs.lon1 && inputs.lon2 && validLonLat(a) && validLonLat(b);
  const preview = complete ? vincenty(a, b) : null;

  useEffect(() => {
    const feats: GeoJSON.Feature[] = [];
    if (inputs.lon1 && validLonLat(a)) feats.push({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: a } });
    if (complete) {
      feats.push({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: b } });
      feats.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [a, b] } });
    }
    for (const m of maps.current) {
      const src = m.getSource("line") as GeoJSONSource | undefined;
      src?.setData({ type: "FeatureCollection", features: feats });
    }
  });

  const set = (k: keyof typeof inputs) => (e: React.ChangeEvent<HTMLInputElement>) => setInputs((s) => ({ ...s, [k]: e.target.value }));

  return (
    <div className="compare">
      <div className="compare__stage" role="group" aria-label={`Comparison of ${left.label} and ${right.label}`}>
        <div ref={rightEl} className="compare__map" />
        <div ref={leftEl} className="compare__map compare__map--top" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} aria-hidden="true" />
        <div className="compare__divider" style={{ left: `${split}%` }} aria-hidden="true"><span /></div>
        <span className="compare__tag compare__tag--l">{left.label}</span>
        <span className="compare__tag compare__tag--r">{right.label}</span>
        {failed && <p className="compare__fail" role="alert">Map unavailable: {failed}. Enter coordinates below to measure.</p>}
      </div>
      <div className="compare__bar">
        <label htmlFor="swipe">Swipe position</label>
        <input id="swipe" type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-valuetext={`${split}% ${left.label}, ${100 - split}% ${right.label}`} />
        <span className="mono">{split}%</span>
      </div>
      <form action={action} className="measure">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <p className="px-cell-muted">Click two points on the map, or type WGS 84 coordinates.</p>
        <div className="measure__grid">
          <label>Point A longitude<input name="lon1" inputMode="decimal" value={inputs.lon1} onChange={set("lon1")} /></label>
          <label>Point A latitude<input name="lat1" inputMode="decimal" value={inputs.lat1} onChange={set("lat1")} /></label>
          <label>Point B longitude<input name="lon2" inputMode="decimal" value={inputs.lon2} onChange={set("lon2")} /></label>
          <label>Point B latitude<input name="lat2" inputMode="decimal" value={inputs.lat2} onChange={set("lat2")} /></label>
          <label className="measure__label">Label<input name="label" placeholder="Bluff edge transect B" /></label>
        </div>
        <div className="measure__out">
          <output aria-live="polite">{preview !== null ? <><strong>{preview.toLocaleString("en-US", { maximumFractionDigits: 1 })} m</strong> <span className="px-cell-muted">Vincenty inverse, WGS 84 (preview)</span></> : <span className="px-cell-muted">No length yet</span>}</output>
          <button className="px-btn px-btn--primary" type="submit" disabled={!complete}>Save measurement</button>
        </div>
      </form>
    </div>
  );
}
