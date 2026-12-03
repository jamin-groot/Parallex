/**
 * Simulated civilian flight operations (ADR 0004).
 *
 * Everything here is pure and deterministic: given the scenario and the operator's responses so far, the state at
 * scenario second `t` is always the same. Traffic is fictional, flown only by the operator's own aircraft, and
 * nothing is sent to a real aircraft. Responses are limited to safe outcomes for the operator's own flights:
 * hold, resume, reroute around a restriction, or return to base.
 */

export type LonLat = [number, number];
export type CommandKind = "hold" | "resume" | "reroute" | "land";
export type Phase = "scheduled" | "blocked" | "airborne" | "holding" | "returning" | "landed";

export interface Zone {
  id: string; code: string; name: string; kind: "heliport" | "event" | "airport";
  center: LonLat; radiusM: number; ceilingM: number; activeFrom?: number; activeTo?: number;
}
export interface Mission {
  id: string; assetId: string; purpose: string; area: string; altM: number; speedMs: number; startS: number;
  /** Seconds of flight from 100 % charge. */
  enduranceS: number; batteryStart: number; route: LonLat[];
  /** Pre-planned diversion around a restriction: fly `via`, then continue with `then`. */
  reroute?: { via: LonLat[]; then: LonLat[]; note: string };
}
export interface OpsCommand { id: string; tenantId: string; flightId: string; kind: CommandKind; atS: number; by: string; at: string }

export interface FlightState {
  id: string; assetId: string; phase: Phase; pos: LonLat; heading: number; altM: number; speedMs: number;
  battery: number; path: LonLat[]; rerouted: boolean; airborneS: number; landedAtS?: number; blockedReason?: string;
}
export type AlertKind = "separation" | "zone" | "battery";
export interface OpsAlert {
  id: string; kind: AlertKind; severity: "warning" | "caution"; flights: string[]; zoneId?: string;
  /** Seconds from now until it happens; 0 means it is happening now. */
  inS: number; title: string; detail: string; suggest: Array<{ flightId: string; kind: CommandKind }>;
}

export const LOOKAHEAD_S = 60;
export const SEP_H_M = 150;
export const SEP_V_M = 30;
export const RESERVE_PCT = 15;
export const SCENARIO_END_S = 480;
export const SCENARIO_EPOCH = "2026-12-03T15:00:00Z";

/* ---------- Local metric projection (equirectangular around the scenario origin; < 0.1 % error at this scale) ---------- */
const O: LonLat = [-117.7845, 33.5448];
const KX = 111_320 * Math.cos((O[1] * Math.PI) / 180);
const KY = 110_574;
export const toXY = (p: LonLat): [number, number] => [(p[0] - O[0]) * KX, (p[1] - O[1]) * KY];
export const toLL = (x: number, y: number): LonLat => [O[0] + x / KX, O[1] + y / KY];
export const distM = (a: LonLat, b: LonLat) => {
  const [ax, ay] = toXY(a), [bx, by] = toXY(b);
  return Math.hypot(bx - ax, by - ay);
};
const bearing = (a: LonLat, b: LonLat) => {
  const [ax, ay] = toXY(a), [bx, by] = toXY(b);
  return ((Math.atan2(bx - ax, by - ay) * 180) / Math.PI + 360) % 360;
};
export const pathLength = (p: LonLat[]) => p.slice(1).reduce((s, q, i) => s + distM(p[i]!, q), 0);
/** Point at distance `d` along a polyline, with the heading of that segment. */
export function along(p: LonLat[], d: number): { pos: LonLat; heading: number; done: boolean } {
  let rest = Math.max(0, d);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, L = distM(a, b);
    if (rest <= L && L > 0) {
      const f = rest / L;
      return { pos: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], heading: bearing(a, b), done: false };
    }
    rest -= L;
  }
  const n = p.length;
  return { pos: p[n - 1]!, heading: n > 1 ? bearing(p[n - 2]!, p[n - 1]!) : 0, done: true };
}
/** Shortest distance from point to a polyline (metres). */
export function distToPath(pt: LonLat, p: LonLat[]) {
  const [px, py] = toXY(pt);
  let best = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = toXY(p[i - 1]!), [bx, by] = toXY(p[i]!);
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const f = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(px - (ax + dx * f), py - (ay + dy * f)));
  }
  return best;
}

/* ---------- Scenario: one simulated survey day for the Coastal Fleet (fictional places and aircraft) ---------- */
export const BASE: LonLat = [-117.78353, 33.54183];

export const ZONES: Zone[] = [
  { id: "z_h1", code: "H1", name: "Clinic heliport H1", kind: "heliport", center: [-117.7810, 33.5442], radiusM: 130, ceilingM: 150 },
  { id: "z_ev", code: "EV", name: "Amphitheatre event restriction", kind: "event", center: [-117.7928, 33.5482], radiusM: 170, ceilingM: 120, activeFrom: 240, activeTo: 480 },
];

const lawnmower = (x0: number, x1: number, y0: number, dy: number, rows: number): LonLat[] =>
  Array.from({ length: rows }, (_, i) => (i % 2 ? [toLL(x1, y0 + i * dy), toLL(x0, y0 + i * dy)] : [toLL(x0, y0 + i * dy), toLL(x1, y0 + i * dy)])).flat();

export const MISSIONS: Mission[] = [
  {
    id: "F-101", assetId: "PX-1024", purpose: "Canyon drainage survey", area: "SA-104", altM: 90, speedMs: 13, startS: 0,
    enduranceS: 2400, batteryStart: 96,
    route: [BASE, ...lawnmower(-470, -40, 120, 95, 7), BASE],
  },
  {
    id: "F-102", assetId: "QX-1023", purpose: "Ridge vegetation inspection", area: "SA-103", altM: 60, speedMs: 6, startS: 150,
    enduranceS: 1500, batteryStart: 92,
    route: [BASE, [-117.7795, 33.5459], [-117.7775, 33.5459], [-117.7775, 33.5473], [-117.7795, 33.5473], [-117.7795, 33.5459], BASE],
    reroute: {
      via: [[-117.7786, 33.5420]],
      then: [[-117.7795, 33.5459], [-117.7775, 33.5459], [-117.7775, 33.5473], [-117.7795, 33.5473], [-117.7795, 33.5459], [-117.7786, 33.5420], BASE],
      note: "East of heliport H1",
    },
  },
  {
    id: "F-103", assetId: "TV-1022", purpose: "Bluff erosion mapping", area: "SA-102", altM: 90, speedMs: 10, startS: 80,
    enduranceS: 1800, batteryStart: 36,
    route: [BASE, ...lawnmower(-560, -330, -110, 70, 4), toLL(-300, 600), toLL(-40, 640), BASE],
  },
  {
    id: "F-104", assetId: "PX-1021", purpose: "Hangar apron photo pass", area: "SA-101", altM: 70, speedMs: 12, startS: 300,
    enduranceS: 2400, batteryStart: 90,
    route: [BASE, toLL(200, -80), toLL(200, 40), BASE],
  },
];

/* ---------- Dispatch: only airworthy aircraft fly ---------- */
export interface Airworthiness { assetId: string; status: string; nextInspection: string; certificateExpiry: string }
export function dispatchBlock(a: Airworthiness | undefined, today: string): string | null {
  if (!a) return "Aircraft is not registered to this organization";
  if (a.certificateExpiry < today) return `Certificate expired ${a.certificateExpiry}`;
  if (a.nextInspection < today) return `Inspection overdue since ${a.nextInspection}`;
  if (a.status !== "active") return "Aircraft is not in service";
  return null;
}

/* ---------- Simulation ---------- */
export function simulate(m: Mission, cmds: OpsCommand[], t: number, blocked?: string | null): FlightState {
  const base = { id: m.id, assetId: m.assetId, altM: 0, speedMs: 0, rerouted: false, airborneS: 0 };
  if (blocked) return { ...base, phase: "blocked", pos: m.route[0]!, heading: 0, battery: m.batteryStart, path: m.route, blockedReason: blocked };
  if (t < m.startS) return { ...base, phase: "scheduled", pos: m.route[0]!, heading: along(m.route, 0).heading, battery: m.batteryStart, path: m.route };

  const mine = cmds.filter((c) => c.flightId === m.id && c.atS <= t && c.atS >= m.startS).sort((a, b) => a.atS - b.atS);
  let path = m.route, d = 0, clock = m.startS, holding = false, returning = false, rerouted = false;
  let landedAt: number | undefined;
  const advance = (to: number) => {
    if (landedAt !== undefined || to <= clock) { clock = Math.max(clock, to); return; }
    if (!holding) {
      const L = pathLength(path);
      const need = (L - d) / m.speedMs;
      if (need <= to - clock) { d = L; landedAt = clock + need; }
      else d += (to - clock) * m.speedMs;
    }
    clock = to;
  };
  for (const c of mine) {
    advance(c.atS);
    if (landedAt !== undefined) break;
    const here = along(path, d).pos;
    if (c.kind === "hold") holding = true;
    else if (c.kind === "resume") holding = false;
    else if (c.kind === "reroute" && m.reroute && !returning) { path = [here, ...m.reroute.via, ...m.reroute.then]; d = 0; rerouted = true; holding = false; }
    else if (c.kind === "land") { path = [here, m.route[m.route.length - 1]!]; d = 0; returning = true; holding = false; }
  }
  advance(t);
  const at = along(path, d);
  const airborneS = (landedAt ?? t) - m.startS;
  const battery = Math.max(0, m.batteryStart - (airborneS * 100) / m.enduranceS);
  const phase: Phase = landedAt !== undefined ? "landed" : holding ? "holding" : returning ? "returning" : "airborne";
  return {
    ...base, phase, pos: at.pos, heading: at.heading, path, rerouted, airborneS, landedAtS: landedAt, battery,
    altM: phase === "landed" ? 0 : m.altM, speedMs: phase === "airborne" || phase === "returning" ? m.speedMs : 0,
  };
}

const flying = (s: FlightState) => s.phase === "airborne" || s.phase === "holding" || s.phase === "returning";
export const zoneActive = (z: Zone, t: number) => (z.activeFrom ?? -Infinity) <= t && t < (z.activeTo ?? Infinity);

/** Battery the flight needs to get home from here with the reserve intact. */
export function batteryNeeded(m: Mission, s: FlightState) {
  const home = m.route[m.route.length - 1]!;
  return RESERVE_PCT + ((distM(s.pos, home) / m.speedMs) * 100) / m.enduranceS;
}

/**
 * Alerts at scenario second `t`: everything the operator should act on now or within the look-ahead window,
 * assuming flights keep doing what they were last told. Each alert names safe responses for the operator's own flights.
 */
export function alertsAt(missions: Mission[], cmds: OpsCommand[], t: number, blocked: Record<string, string | null> = {}): OpsAlert[] {
  const known = cmds.filter((c) => c.atS <= t);
  const out: OpsAlert[] = [];
  const steps = Array.from({ length: LOOKAHEAD_S / 5 + 1 }, (_, i) => t + i * 5);
  const frames = steps.map((s) => missions.map((m) => simulate(m, known, s, blocked[m.id])));
  const now = frames[0]!;
  const byId = (id: string) => missions.find((m) => m.id === id)!;

  for (let i = 0; i < missions.length; i++) {
    for (let j = i + 1; j < missions.length; j++) {
      const hit = frames.findIndex((f) => {
        const a = f[i]!, b = f[j]!;
        return flying(a) && flying(b) && Math.abs(a.altM - b.altM) < SEP_V_M && distM(a.pos, b.pos) < SEP_H_M;
      });
      if (hit < 0 || !flying(now[i]!) || !flying(now[j]!)) continue;
      const a = now[i]!, b = now[j]!, inS = hit * 5;
      // The flight with less battery margin goes home; the other holds. Holding flights are never asked to move.
      const give = a.phase === "holding" ? b : b.phase === "holding" ? a : (a.battery - batteryNeeded(byId(a.id), a) < b.battery - batteryNeeded(byId(b.id), b) ? a : b);
      const other = give === a ? b : a;
      out.push({
        id: `sep:${a.id}:${b.id}`, kind: "separation", severity: inS === 0 ? "warning" : "caution", flights: [a.id, b.id], inS,
        title: inS === 0 ? `Loss of separation: ${a.id} and ${b.id}` : `Predicted conflict: ${a.id} and ${b.id} in ${inS} s`,
        detail: `${Math.round(distM(a.pos, b.pos))} m apart now, both at ${a.altM} m. Minimum is ${SEP_H_M} m or ${SEP_V_M} m vertical.`,
        suggest: [{ flightId: give.id, kind: "hold" }, { flightId: give.id, kind: "land" }, ...(other.phase === "holding" ? [] : [{ flightId: other.id, kind: "hold" as const }])],
      });
    }
  }

  for (const z of ZONES) {
    missions.forEach((m, i) => {
      const s = now[i]!;
      if (!flying(s)) return;
      const hit = frames.findIndex((f, k) => {
        const x = f[i]!;
        return flying(x) && zoneActive(z, steps[k]!) && x.altM <= z.ceilingM && distM(x.pos, z.center) < z.radiusM;
      });
      if (hit < 0) return;
      const inS = hit * 5;
      const canReroute = !!m.reroute && !s.rerouted && s.phase !== "returning";
      out.push({
        id: `zone:${m.id}:${z.id}`, kind: "zone", severity: inS === 0 ? "warning" : "caution", flights: [m.id], zoneId: z.id, inS,
        title: inS === 0 ? `${m.id} is inside ${z.code} ${z.name}` : `${m.id} enters ${z.code} ${z.name} in ${inS} s`,
        detail: `Restriction up to ${z.ceilingM} m${z.activeTo !== undefined ? `, active ${clockLabel(z.activeFrom ?? 0)}–${clockLabel(z.activeTo)}` : ""}. Flight is at ${s.altM} m.`,
        suggest: [...(canReroute ? [{ flightId: m.id, kind: "reroute" as const }] : []), ...(s.phase === "holding" ? [] : [{ flightId: m.id, kind: "hold" as const }]), { flightId: m.id, kind: "land" }],
      });
    });
  }

  missions.forEach((m, i) => {
    const s = now[i]!;
    if (!flying(s) || s.phase === "returning") return;
    const need = batteryNeeded(m, s);
    const hit = frames.findIndex((f) => flying(f[i]!) && f[i]!.battery < batteryNeeded(m, f[i]!) + 3);
    if (hit < 0) return;
    const inS = hit * 5;
    out.push({
      id: `bat:${m.id}`, kind: "battery", severity: inS === 0 ? "warning" : "caution", flights: [m.id], inS,
      title: inS === 0 ? `${m.id} must return to keep its ${RESERVE_PCT} % reserve` : `${m.id} reaches its return point in ${inS} s`,
      detail: `Battery ${s.battery.toFixed(0)} %. Getting home now needs ${need.toFixed(0)} % including the reserve.`,
      suggest: [{ flightId: m.id, kind: "land" }],
    });
  });

  return out.sort((a, b) => (a.severity === b.severity ? a.inS - b.inS : a.severity === "warning" ? -1 : 1));
}

/** Why a response cannot be applied right now, or null when it can. The server checks this before saving. */
export function commandBlock(m: Mission | undefined, cmds: OpsCommand[], kind: CommandKind, t: number, blocked?: string | null): string | null {
  if (!m) return "Unknown flight";
  if (!Number.isFinite(t) || t < 0 || t > SCENARIO_END_S) return "Scenario time is out of range";
  const s = simulate(m, cmds, t, blocked);
  if (s.phase === "blocked") return `${m.id} is grounded: ${s.blockedReason}`;
  if (s.phase === "scheduled") return `${m.id} has not taken off yet`;
  if (s.phase === "landed") return `${m.id} has already landed`;
  if (kind === "hold" && s.phase === "holding") return `${m.id} is already holding`;
  if (kind === "resume" && s.phase !== "holding") return `${m.id} is not holding`;
  if (kind === "reroute" && !m.reroute) return `${m.id} has no planned diversion`;
  if (kind === "reroute" && s.rerouted) return `${m.id} is already on its diversion`;
  if (kind === "reroute" && s.phase === "returning") return `${m.id} is returning to base`;
  if (kind === "land" && s.phase === "returning") return `${m.id} is already returning to base`;
  return null;
}

export const clockLabel = (s: number) => {
  const d = new Date(Date.parse(SCENARIO_EPOCH) + Math.round(s) * 1000).toISOString();
  return d.slice(11, 16);
};
export const tPlus = (s: number) => `T+${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const COMMAND_LABEL: Record<CommandKind, string> = { hold: "Hold", resume: "Resume", reroute: "Reroute", land: "Return to base" };
