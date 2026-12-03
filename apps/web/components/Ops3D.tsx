"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { EnvironmentControls, TilesAttributionOverlay, TilesPlugin, TilesRenderer } from "3d-tiles-renderer/r3f";
import { GoogleCloudAuthPlugin, ReorientationPlugin } from "3d-tiles-renderer/plugins";
import { BASE, ZONES, clockLabel, toLL, zoneActive, type FlightState, type LonLat, type OpsAlert } from "@/lib/ops";
import {
  DEM_Z, ELEVATION_URL, GEOID_N_M, IMAGERY_URL, IMAGERY_Z, decodeTerrarium, surfaceElevation, densify, elevationAt, scenarioBounds, tileOf, tileRange, toScene, type DemGrid,
} from "@/lib/terrain";

/**
 * 3D operations view (ADR 0005). Two ground sources in one scene frame (+Y up, +Z north, +X west):
 * Google Photorealistic 3D Tiles when an API key is configured, otherwise USGS imagery draped on public elevation tiles.
 * Flights, routes and restrictions are our own overlays, drawn at their simulated altitude above the ground.
 * Aircraft symbols are enlarged for legibility; they are not to scale.
 */

const O: LonLat = [-117.7845, 33.5448];
const C = { ok: "#7fd36e", alert: "#ff9255", hold: "#afeada", landed: "#8a8a8b", route: "#ffffff", zone: "#f26b2a", base: "#afeada" };

export interface Ops3DProps {
  googleKey: string | null;
  states: FlightState[]; ahead: FlightState[]; trails: LonLat[][]; alerts: OpsAlert[];
  layers: { routes: boolean; trails: boolean; ahead: boolean; zones: boolean; labels: boolean };
  t: number; sel: string; inAlert: Set<string>; onSelect: (id: string) => void;
  onStatus: (s: { ground: string; error?: string }) => void;
}

/* ---------- Loading public tiles ---------- */
const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(`Could not load ${new URL(url).host}`));
    img.src = url;
  });

async function mosaic(z: number, url: (z: number, x: number, y: number) => string) {
  const r = tileRange(scenarioBounds(), z);
  const cols = r.x1 - r.x0 + 1, rows = r.y1 - r.y0 + 1;
  const canvas = document.createElement("canvas");
  canvas.width = cols * 256;
  canvas.height = rows * 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  await Promise.all(
    Array.from({ length: cols * rows }, async (_, i) => {
      const x = r.x0 + (i % cols), y = r.y0 + Math.floor(i / cols);
      ctx.drawImage(await loadImage(url(z, x, y)), (x - r.x0) * 256, (y - r.y0) * 256, 256, 256);
    }),
  );
  return { canvas, ctx, x0: r.x0, y0: r.y0, cols, rows };
}

async function loadDem(): Promise<DemGrid> {
  const m = await mosaic(DEM_Z, ELEVATION_URL);
  const px = m.ctx.getImageData(0, 0, m.canvas.width, m.canvas.height).data;
  const data = new Float32Array(m.canvas.width * m.canvas.height);
  for (let i = 0; i < data.length; i++) data[i] = surfaceElevation(decodeTerrarium(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!));
  return { z: DEM_Z, x0: m.x0, y0: m.y0, cols: m.cols, rows: m.rows, data };
}

function terrainGeometry(dem: DemGrid, base: number, img: { x0: number; y0: number; cols: number; rows: number }) {
  const b = scenarioBounds();
  const step = 20;
  const nx = Math.ceil((b.east - b.west) / step), ny = Math.ceil((b.north - b.south) / step);
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3), uv = new Float32Array((nx + 1) * (ny + 1) * 2);
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const e = b.west + (i * (b.east - b.west)) / nx, n = b.south + (j * (b.north - b.south)) / ny;
      const k = j * (nx + 1) + i;
      const ll = toLL(e, n);
      pos.set([-e, elevationAt(dem, ll) - base, n], k * 3);
      const t = tileOf(ll, IMAGERY_Z);
      uv.set([(t.x - img.x0) / img.cols, 1 - (t.y - img.y0) / img.rows], k * 2);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, c = a + nx + 1;
    index.push(a, a + 1, c, a + 1, c + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ---------- Scene pieces ---------- */
/** Screen-space thick line (three's Line2), drawn over the ground so tracks stay readable. */
function Line({ pts, color, dashed, opacity = 1, width = 2.5 }: { pts: [number, number, number][]; color: string; dashed?: boolean; opacity?: number; width?: number }) {
  const size = useThree((st) => st.size);
  const obj = useMemo(() => {
    const g = new LineGeometry();
    g.setPositions(pts.flat());
    const m = new LineMaterial({ color, linewidth: width, dashed: !!dashed, dashSize: 16, gapSize: 11, transparent: true, opacity, depthTest: false });
    const l = new Line2(g, m);
    if (dashed) l.computeLineDistances();
    l.renderOrder = 2;
    return l;
  }, [pts, color, dashed, opacity, width]);
  useEffect(() => { (obj.material as LineMaterial).resolution.set(size.width, size.height); }, [obj, size]);
  useEffect(() => () => { obj.geometry.dispose(); (obj.material as LineMaterial).dispose(); }, [obj]);
  return <primitive object={obj} />;
}

function Label({ text, color, position }: { text: string; color: string; position: [number, number, number] }) {
  const sprite = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(18,18,19,.88)";
    g.beginPath();
    g.roundRect(4, 8, 504, 80, 14);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = "#f2f2f2";
    g.font = "600 40px Inter, system-ui, sans-serif";
    g.textBaseline = "middle";
    g.fillText(text, 24, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false }));
    s.scale.set(0.12, 0.0225, 1);
    s.center.set(-0.08, 0);
    s.renderOrder = 5;
    return s;
  }, [text, color]);
  useEffect(() => () => { sprite.material.map?.dispose(); sprite.material.dispose(); }, [sprite]);
  return <primitive object={sprite} position={position} />;
}

function Aircraft({ s, y, color, selected, label, onSelect }: { s: FlightState; y: number; color: string; selected: boolean; label: boolean; onSelect: () => void }) {
  const [x, , z] = toScene(s.pos, 0);
  const h = (s.heading * Math.PI) / 180;
  const ground = y - (s.phase === "landed" ? 0 : s.altM);
  return (
    <group position={[x, 0, z]}>
      <Line pts={[[0, ground, 0], [0, y, 0]]} color={color} opacity={0.7} width={1.5} />
      <mesh position={[0, y, 0]} rotation={[Math.PI / 2, -h, 0, "YXZ"]} onClick={(e) => { e.stopPropagation(); onSelect(); }} renderOrder={4}>
        <coneGeometry args={[16, 42, 4]} />
        <meshBasicMaterial color={color} depthTest={false} transparent />
      </mesh>
      <mesh position={[0, ground + 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[14, selected ? 22 : 18, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
      {label && <Label text={`${s.id} · ${s.phase === "landed" ? "LANDED" : `${s.altM} m · ${s.battery.toFixed(0)}%`}`} color={selected ? "#ffffff" : color} position={[0, y + 22, 0]} />}
    </group>
  );
}

function Zone({ z, active, groundAt, label }: { z: (typeof ZONES)[number]; active: boolean; groundAt: (p: LonLat) => number; label: string | null }) {
  const [x, , zz] = toScene(z.center, 0);
  const g = groundAt(z.center);
  const ring = useMemo(() => Array.from({ length: 65 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    return [Math.cos(a) * z.radiusM, 0, Math.sin(a) * z.radiusM] as [number, number, number];
  }), [z.radiusM]);
  const top = useMemo(() => ring.map(([a, , b]) => [a, z.ceilingM, b] as [number, number, number]), [ring, z.ceilingM]);
  return (
    <group position={[x, g, zz]}>
      <mesh position={[0, z.ceilingM / 2, 0]} renderOrder={1}>
        <cylinderGeometry args={[z.radiusM, z.radiusM, z.ceilingM, 64, 1, true]} />
        <meshBasicMaterial color={C.zone} transparent opacity={active ? 0.16 : 0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Line pts={ring} color={active ? C.zone : C.landed} />
      <Line pts={top} color={active ? C.zone : C.landed} dashed width={1.5} />
      {label && <Label text={label} color={active ? C.zone : C.landed} position={[0, z.ceilingM + 10, 0]} />}
    </group>
  );
}

function GoogleGround({ apiKey, baseElev, onFail }: { apiKey: string; baseElev: number; onFail: (msg: string) => void }) {
  const auth = useMemo(() => [{ apiToken: apiKey, autoRefreshToken: true }], [apiKey]);
  const reorient = useMemo(() => [{ lat: (O[1] * Math.PI) / 180, lon: (O[0] * Math.PI) / 180, height: baseElev + GEOID_N_M, recenter: true }], [baseElev]);
  return (
    <TilesRenderer onLoadError={(e: { tile: unknown; error: Error }) => { if (e.tile === null) onFail(e.error?.message || "root tileset failed"); }}>
      <TilesPlugin plugin={GoogleCloudAuthPlugin} args={auth} />
      <TilesPlugin plugin={ReorientationPlugin} args={reorient} />
      <TilesAttributionOverlay className="ops3d__credits" />
    </TilesRenderer>
  );
}

export default function Ops3D(p: Ops3DProps) {
  const { onStatus } = p;
  const [dem, setDem] = useState<DemGrid | null>(null);
  const [terrain, setTerrain] = useState<{ geo: THREE.BufferGeometry; tex: THREE.Texture } | null>(null);
  const [googleFailed, setGoogleFailed] = useState(false);
  const useGoogle = !!p.googleKey && !googleFailed;
  const onGoogleFail = useMemo(() => (msg: string) => {
    setGoogleFailed(true);
    onStatus({ ground: "terrain", error: `Google 3D tiles did not load (${msg}). Showing public terrain instead.` });
  }, [onStatus]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await loadDem();
        if (!live) return;
        setDem(d);
        if (p.googleKey) onStatus({ ground: "google" });
        const img = await mosaic(IMAGERY_Z, IMAGERY_URL);
        if (!live) return;
        const tex = new THREE.CanvasTexture(img.canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        setTerrain({ geo: terrainGeometry(d, elevationAt(d, O), img), tex });
        if (!p.googleKey) onStatus({ ground: "terrain" });
      } catch (e) {
        if (live) onStatus({ ground: "none", error: `3D ground unavailable: ${e instanceof Error ? e.message : "terrain could not be loaded"}` });
      }
    })();
    return () => { live = false; };
  }, [p.googleKey, onStatus]);
  useEffect(() => () => { terrain?.geo.dispose(); terrain?.tex.dispose(); }, [terrain]);

  const base = dem ? elevationAt(dem, O) : 0;
  const groundAt = useMemo(() => (q: LonLat) => (dem ? elevationAt(dem, q) - base : 0), [dem, base]);
  const at = (q: LonLat, up: number) => toScene(q, groundAt(q) + up);
  const b = scenarioBounds();
  const centre: [number, number, number] = [-(b.west + b.east) / 2, 0, (b.south + b.north) / 2];
  const routes = useMemo(() => p.states.map((s) => densify(s.path)), [p.states]);

  if (!dem) return <div className="ops3d ops3d--loading" role="status">Loading elevation…</div>;
  const color = (s: FlightState) => (s.phase === "landed" ? C.landed : p.inAlert.has(s.id) ? C.alert : s.phase === "holding" || s.phase === "returning" ? C.hold : C.ok);
  const [bx, , bz] = toScene(BASE, 0);

  return (
    <div className="ops3d">
      <Canvas
        camera={{ position: [centre[0] - 1300, 1700, centre[2] - 2100], fov: 45, near: 2, far: 60000 }}
        onCreated={({ camera }) => camera.lookAt(centre[0], 0, centre[2])}
        gl={{ antialias: true }}
        aria-label="3D operations view. Flights, alerts and airspace are also listed in the side panels."
      >
        <color attach="background" args={["#0b0c0c"]} />
        {useGoogle ? <GoogleGround apiKey={p.googleKey!} baseElev={base} onFail={onGoogleFail} /> : terrain && (
          <mesh geometry={terrain.geo}>
            <meshBasicMaterial map={terrain.tex} color="#b4b4b4" />
          </mesh>
        )}
        <EnvironmentControls />
        <mesh position={[bx, groundAt(BASE) + 1, bz]}>
          <cylinderGeometry args={[16, 16, 2, 24]} />
          <meshBasicMaterial color={C.base} transparent opacity={0.6} />
        </mesh>
        {p.layers.zones && ZONES.map((z) => {
          const on = zoneActive(z, p.t);
          return <Zone key={z.id} z={z} active={on} groundAt={groundAt} label={p.layers.labels ? `${z.code} · ${on ? `NO-FLY TO ${z.ceilingM} m` : z.activeFrom !== undefined && p.t < z.activeFrom ? `FROM ${clockLabel(z.activeFrom)}` : "ENDED"}` : null} />;
        })}
        {p.states.map((s, i) => {
          if (s.phase === "blocked") return null;
          const m = s.altM || 0;
          const alt = s.phase === "scheduled" || s.phase === "landed" ? 0 : m;
          return (
            <group key={s.id}>
              {p.layers.routes && s.phase !== "landed" && <Line pts={routes[i]!.map((q) => at(q, s.phase === "scheduled" ? 0 : m || 1))} color={s.rerouted ? C.hold : C.route} dashed width={1.5} opacity={s.id === p.sel ? 0.85 : 0.45} />}
              {p.layers.trails && p.trails[i]!.length > 1 && <Line pts={[...p.trails[i]!, s.pos].map((q) => at(q, alt || m))} color={p.inAlert.has(s.id) ? C.alert : C.ok} width={3.5} />}
              {p.layers.ahead && (s.phase === "airborne" || s.phase === "returning") && <Line pts={densify([s.pos, p.ahead[i]!.pos], 30).map((q) => at(q, m))} color={C.hold} dashed />}
              {s.phase !== "scheduled" && <Aircraft s={s} y={groundAt(s.pos) + alt} color={color(s)} selected={s.id === p.sel} label={p.layers.labels} onSelect={() => p.onSelect(s.id)} />}
            </group>
          );
        })}
        {p.alerts.filter((a) => a.kind === "separation").map((a) => {
          const [s1, s2] = a.flights.map((id) => p.states.find((s) => s.id === id)!);
          return <Line key={a.id} pts={[at(s1!.pos, s1!.altM), at(s2!.pos, s2!.altM)]} color={C.alert} dashed={a.severity !== "warning"} width={3} />;
        })}
      </Canvas>
      <p className="ops3d__note">
        {useGoogle ? <><b className="ops3d__google">Google Maps</b> Photorealistic 3D Tiles · overlays by PARALLAX</> : <>Imagery: USGS The National Map · Elevation: USGS 3DEP via AWS Terrain Tiles · Aircraft symbols not to scale</>}
      </p>
    </div>
  );
}

