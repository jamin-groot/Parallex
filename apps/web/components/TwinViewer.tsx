"use client";

import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import * as THREE from "three";
import type { CameraState } from "./twinCamera";

/**
 * Aircraft twin adapter (P03, Visual PRD §5 "3D twin").
 * Procedural fixture model of the fictional PX-210 airframe. Node names bind to stable component IDs.
 * Orbit is user-initiated; wheel zoom only while the canvas owns focus; on-demand rendering.
 */

interface PartDef { node: string; geo: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number]; wire?: boolean; ribs?: THREE.BufferGeometry }

/** Rib and spar lines for a tapered planform in shape space (x = span, y = chord), matching the reference wireframe density. */
function planformLines(half: number, rootLE: number, rootTE: number, tipLE: number, tipTE: number, step: number, z = 0) {
  const pts: number[] = [];
  const at = (x: number) => {
    const t = Math.abs(x) / half;
    return [rootLE + (tipLE - rootLE) * t, rootTE + (tipTE - rootTE) * t] as const;
  };
  for (let x = -half; x <= half + 1e-6; x += step) {
    const [le, te] = at(x);
    pts.push(x, le, z, x, te, z);
  }
  for (const f of [0.25, 0.55, 0.8]) {
    for (let x = -half; x < half - 1e-6; x += step) {
      const [a1, b1] = at(x), [a2, b2] = at(x + step);
      pts.push(x, a1 + (b1 - a1) * f, z, x + step, a2 + (b2 - a2) * f, z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

function buildParts(): PartDef[] {
  const profile = [
    [0, -3.2], [0.1, -3.17], [0.18, -3.1], [0.3, -2.9], [0.42, -2.6], [0.5, -2.2], [0.55, -1.8], [0.58, -1.2], [0.58, -0.6], [0.56, 0.1], [0.52, 0.8], [0.45, 1.4], [0.36, 1.9], [0.28, 2.3], [0.2, 2.7], [0.12, 3.0], [0, 3.05],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const fuselage = new THREE.LatheGeometry(profile, 28);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.55); wingShape.lineTo(6.2, -0.25); wingShape.lineTo(6.2, 0.18); wingShape.lineTo(0, 0.55); wingShape.lineTo(-6.2, 0.18); wingShape.lineTo(-6.2, -0.25); wingShape.closePath();
  const wing = new THREE.ExtrudeGeometry(wingShape, { depth: 0.09, bevelEnabled: false, steps: 1 });
  const hstab = new THREE.BoxGeometry(2.6, 0.05, 0.5, 6, 1, 2);
  const vfin = new THREE.BoxGeometry(0.05, 1.0, 0.55, 1, 4, 2);
  const aileron = new THREE.BoxGeometry(1.8, 0.04, 0.18, 4, 1, 1);
  const battery = new THREE.BoxGeometry(0.62, 0.38, 1.1, 3, 2, 4);
  const avionics = new THREE.BoxGeometry(0.5, 0.3, 0.6, 2, 2, 2);
  const pitot = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6);
  const camera = new THREE.SphereGeometry(0.22, 12, 8);
  const hub = new THREE.CylinderGeometry(0.12, 0.08, 0.25, 12);
  const blade = new THREE.BoxGeometry(0.08, 1.5, 0.03);
  const strut = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6);
  const wheel = new THREE.TorusGeometry(0.11, 0.04, 6, 14);
  return [
    { node: "fuselage", geo: fuselage, rot: [Math.PI / 2, 0, 0], wire: true },
    { node: "wing", geo: wing, pos: [0, 0.32, -0.45], rot: [Math.PI / 2, 0, 0], ribs: planformLines(6.2, -0.55, 0.55, -0.25, 0.18, 0.31) },
    { node: "aileron_l", geo: aileron, pos: [-4.6, 0.28, -0.22] },
    { node: "aileron_r", geo: aileron, pos: [4.6, 0.28, -0.22] },
    { node: "tail", geo: hstab, pos: [0, 0.15, 2.75] },
    { node: "tail", geo: vfin, pos: [0, 0.6, 2.75] },
    { node: "battery", geo: battery, pos: [0, 0, -0.1] },
    { node: "avionics", geo: avionics, pos: [0, 0.05, -1.6] },
    { node: "pitot", geo: pitot, pos: [0, 0.05, -3.5], rot: [Math.PI / 2, 0, 0] },
    { node: "camera", geo: camera, pos: [0, -0.5, -0.9] },
    { node: "propeller", geo: hub, pos: [0, 0, 3.15], rot: [Math.PI / 2, 0, 0] },
    { node: "propeller", geo: blade, pos: [0, 0, 3.3], rot: [0, 0, 0.5] },
    { node: "gear", geo: strut, pos: [0, -0.75, -2.1] },
    { node: "gear", geo: wheel, pos: [0, -1.05, -2.1], rot: [0, Math.PI / 2, 0] },
    { node: "gear", geo: strut, pos: [-0.7, -0.7, 0.2], rot: [0, 0, 0.35] },
    { node: "gear", geo: wheel, pos: [-0.82, -1.02, 0.2], rot: [0, Math.PI / 2, 0] },
    { node: "gear", geo: strut, pos: [0.7, -0.7, 0.2], rot: [0, 0, -0.35] },
    { node: "gear", geo: wheel, pos: [0.82, -1.02, 0.2], rot: [0, Math.PI / 2, 0] },
  ];
}

const WHITE = new THREE.Color("#e9efec");
const GREEN = new THREE.Color("#6dff9b");

function Part({ def, selected, dimmed, hovered, onPick, onHover }: {
  def: PartDef; selected: boolean; dimmed: boolean; hovered: boolean;
  onPick: (node: string, e: ThreeEvent<MouseEvent>) => void; onHover: (node: string | null) => void;
}) {
  const edges = useMemo(() => (def.wire ? new THREE.WireframeGeometry(def.geo) : new THREE.EdgesGeometry(def.geo, 12)), [def]);
  const lineOpacity = dimmed ? 0.06 : selected ? 0.95 : hovered ? 0.75 : def.wire ? 0.28 : 0.55;
  return (
    <group position={def.pos} rotation={def.rot}>
      <mesh
        geometry={def.geo}
        name={def.node}
        onClick={(e) => onPick(def.node, e)}
        onPointerOver={(e) => { e.stopPropagation(); onHover(def.node); }}
        onPointerOut={() => onHover(null)}
      >
        <meshBasicMaterial color={selected ? GREEN : WHITE} transparent opacity={selected ? 0.42 : dimmed ? 0.01 : 0.05} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={edges} raycast={() => null}>
        <lineBasicMaterial color={selected ? GREEN : WHITE} transparent opacity={lineOpacity} depthWrite={false} />
      </lineSegments>
      {def.ribs && (
        <lineSegments geometry={def.ribs} raycast={() => null}>
          <lineBasicMaterial color={selected ? GREEN : WHITE} transparent opacity={lineOpacity * 0.45} depthWrite={false} />
        </lineSegments>
      )}
      {selected &&
        [1.08, 1.22, 1.4].map((k, i) => (
          <mesh key={k} geometry={def.geo} scale={k} raycast={() => null}>
            <meshBasicMaterial color={GREEN} transparent opacity={[0.22, 0.1, 0.05][i]} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
    </group>
  );
}

function Rig({ cam }: { cam: CameraState }) {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    const az = (cam.azimuth * Math.PI) / 180, el = (cam.elevation * Math.PI) / 180;
    camera.position.set(Math.cos(el) * Math.cos(az) * cam.distance, Math.sin(el) * cam.distance, Math.cos(el) * Math.sin(az) * -cam.distance);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [cam, camera, invalidate]);
  return null;
}

function ContextWatch({ onLost }: { onLost: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const h = (e: Event) => { e.preventDefault(); onLost(); };
    el.addEventListener("webglcontextlost", h);
    return () => el.removeEventListener("webglcontextlost", h);
  }, [gl, onLost]);
  return null;
}

export function TwinViewer({
  selectedNode, isolate, cam, onCamera, onSelectNode, onContextLost, label,
}: {
  selectedNode: string | null; isolate: boolean; cam: CameraState; onCamera: (c: CameraState) => void;
  onSelectNode: (node: string) => void; onContextLost: () => void; label: string;
}) {
  const parts = useMemo(() => buildParts(), []);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; moved: number; start: CameraState } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  const pick = (node: string, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if ((drag.current?.moved ?? 0) > 4) return;
    // The fuselage is a translucent shell: components seen through it take priority.
    const inner = e.intersections.find((i) => i.object.name && i.object.name !== "fuselage");
    onSelectNode(inner?.object.name ?? node);
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (document.activeElement !== el) return; // canvas must own focus (PRD §5)
      e.preventDefault();
      onCamera({ ...cam, distance: Math.max(8, Math.min(32, cam.distance + Math.sign(e.deltaY) * 0.9)) });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [cam, onCamera]);

  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 5;
    const k: Record<string, () => CameraState> = {
      ArrowLeft: () => ({ ...cam, azimuth: cam.azimuth - step }),
      ArrowRight: () => ({ ...cam, azimuth: cam.azimuth + step }),
      ArrowUp: () => ({ ...cam, elevation: Math.min(88, cam.elevation + step) }),
      ArrowDown: () => ({ ...cam, elevation: Math.max(-30, cam.elevation - step) }),
      "+": () => ({ ...cam, distance: Math.max(7, cam.distance - 1) }),
      "=": () => ({ ...cam, distance: Math.max(7, cam.distance - 1) }),
      "-": () => ({ ...cam, distance: Math.min(26, cam.distance + 1) }),
    };
    const f = k[e.key];
    if (f) { e.preventDefault(); onCamera(f()); }
  };

  return (
    <div
      ref={wrap}
      className="twin__canvas"
      tabIndex={0}
      role="application"
      aria-roledescription="3D model viewer"
      aria-label={`${label}. Arrow keys orbit, plus and minus zoom. Select components from the component list.`}
      onKeyDown={onKey}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: 0, start: cam }; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || e.buttons !== 1) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        d.moved = Math.hypot(dx, dy);
        if (d.moved > 4) onCamera({ ...d.start, azimuth: d.start.azimuth + dx * 0.4, elevation: Math.max(-30, Math.min(88, d.start.elevation + dy * 0.3)) });
      }}
      onPointerUp={() => { setTimeout(() => (drag.current = null), 0); }}
      style={{ cursor: hover ? "pointer" : "grab" }}
    >
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 32, near: 0.1, far: 200 }} gl={{ antialias: true, alpha: true }}>
        <Rig cam={cam} />
        <ContextWatch onLost={onContextLost} />
        <group rotation={[0, 0, 0]}>
          {parts.map((p, i) => (
            <Part
              key={`${p.node}-${i}`}
              def={p}
              selected={selectedNode === p.node}
              dimmed={isolate && !!selectedNode && selectedNode !== p.node}
              hovered={hover === p.node}
              onPick={pick}
              onHover={setHover}
            />
          ))}
          {/* Wingtip and node lights (decorative) */}
          {[[-6.15, 0.36, -0.2], [6.15, 0.36, -0.2], [0, 1.1, 2.75], [-2.4, 0.4, -0.3], [2.1, 0.4, -0.35]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} raycast={() => null}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshBasicMaterial color={GREEN} />
            </mesh>
          ))}
        </group>
      </Canvas>
    </div>
  );
}
