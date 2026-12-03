"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Chip, Compass, Icon, LegendToggle, MeterBar, Panel, RowTile, SegmentedControl, StatusDot, type Tone } from "@parallax/ui";
import { opsCommand, opsRestart } from "@/lib/actions";
import {
  BASE, COMMAND_LABEL, LOOKAHEAD_S, MISSIONS, SCENARIO_END_S, SEP_H_M, ZONES, alertsAt, clockLabel, simulate, tPlus, zoneActive,
  type CommandKind, type FlightState, type OpsAlert, type OpsCommand,
} from "@/lib/ops";
import { OpsMap, type OpsMapHandle, type View } from "./OpsMap";
import { TopBar, TopBarItem } from "./Shell";
import { useNarrow } from "./useNarrow";

const Ops3D = dynamic(() => import("./Ops3D"), { ssr: false, loading: () => <div className="ops3d ops3d--loading" role="status">Loading 3D view…</div> });

const HOME = { center: [-117.7849, 33.5469] as [number, number], zoom: 15.05 };
type Speed = "1" | "4" | "10";
interface Layers { routes: boolean; trails: boolean; ahead: boolean; zones: boolean; labels: boolean }

const PHASE: Record<FlightState["phase"], { label: string; tone: Tone }> = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  blocked: { label: "Grounded", tone: "alert" },
  airborne: { label: "Airborne", tone: "success" },
  holding: { label: "Holding", tone: "info" },
  returning: { label: "Returning", tone: "info" },
  landed: { label: "Landed", tone: "neutral" },
};

export function OpsConsole({ org, commands, blocks, people, actor, initial, flash, googleKey }: {
  org: { slug: string; name: string; fleet: string };
  commands: OpsCommand[];
  blocks: Record<string, string | null>;
  people: Record<string, string>;
  actor: { name: string; roles: string; canRespond: boolean };
  initial: { t: number; flight: string; playing: boolean; view: "2d" | "3d" };
  flash: { ok?: string; error?: string };
  googleKey: string | null;
}) {
  const [t, setT] = useState(initial.t);
  const [playing, setPlaying] = useState(initial.playing);
  const [speed, setSpeed] = useState<Speed>("4");
  const [sel, setSel] = useState(MISSIONS.some((m) => m.id === initial.flight) ? initial.flight : "F-102");
  const [layers, setLayers] = useState<Layers>({ routes: true, trails: true, ahead: true, zones: true, labels: true });
  const [bearing, setBearing] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const msg = flash.error ?? flash.ok;
  const map = useRef<OpsMapHandle | null>(null);
  const narrow = useNarrow();
  const [view, setView] = useState<"2d" | "3d">(initial.view);
  const [ground, setGround] = useState<{ ground: string; error?: string }>({ ground: "loading" });
  const onStatus = useCallback((s: { ground: string; error?: string }) => setGround(s), []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((x) => Math.min(SCENARIO_END_S, x + 0.1 * Number(speed))), 100);
    return () => clearInterval(id);
  }, [playing, speed]);
  const atEnd = t >= SCENARIO_END_S;

  const sec = Math.floor(t);
  const states = useMemo(() => MISSIONS.map((m) => simulate(m, commands, t, blocks[m.id])), [commands, t, blocks]);
  const alerts = useMemo(() => alertsAt(MISSIONS, commands, sec, blocks), [commands, sec, blocks]);
  const ahead = useMemo(() => MISSIONS.map((m) => simulate(m, commands.filter((c) => c.atS <= t), t + LOOKAHEAD_S, blocks[m.id])), [commands, t, blocks]);
  const trails = useMemo(
    () => MISSIONS.map((m) => {
      if (sec < m.startS || blocks[m.id]) return [];
      const pts = [];
      for (let s = m.startS; s <= sec; s += 4) pts.push(simulate(m, commands, s).pos);
      return pts;
    }),
    [commands, sec, blocks],
  );
  const inAlert = new Set(alerts.flatMap((a) => a.flights));
  const airborne = states.filter((s) => s.phase === "airborne" || s.phase === "holding" || s.phase === "returning").length;
  const selected = states.find((s) => s.id === sel)!;
  const mission = MISSIONS.find((m) => m.id === sel)!;
  const back = (extra = "") => `/org/${org.slug}/operations?t=${sec}&f=${sel}${playing ? "&play=1" : ""}${view === "3d" ? "&view=3d" : ""}${extra}`;

  const respond = (flightId: string, kind: CommandKind) => (
    <form action={opsCommand} key={`${flightId}-${kind}`} className="ops__respond">
      <input type="hidden" name="org" value={org.slug} />
      <input type="hidden" name="back" value={back()} />
      <input type="hidden" name="flight" value={flightId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="t" value={sec} />
      <input type="hidden" name="idem" value={`${org.slug}:${flightId}:${kind}:${sec}:${commands.length}`} />
      <Button type="submit" variant={kind === "land" ? "danger" : "secondary"} disabled={!actor.canRespond} title={actor.canRespond ? undefined : `${actor.name} (${actor.roles}) can watch but not respond`}>
        {COMMAND_LABEL[kind]} {flightId}
      </Button>
    </form>
  );

  return (
    <div className="ws ops">
      {view === "2d" ? (
        <OpsMap
          home={HOME}
          padding={narrow ? { top: 50, left: 40, right: 60, bottom: 30 } : { top: 80, left: 406, right: 374, bottom: 90 }}
          onReady={(h) => (map.current = h)}
          onBearing={setBearing}
          label="Simulated operations map. Flights, alerts and airspace are also listed in the side panels."
        >
          {(v) => <Overlay v={v} states={states} ahead={ahead} trails={trails} alerts={alerts} layers={layers} t={t} sel={sel} inAlert={inAlert} onSelect={setSel} />}
        </OpsMap>
      ) : (
        <Ops3D googleKey={googleKey} states={states} ahead={ahead} trails={trails} alerts={alerts} layers={layers} t={t} sel={sel} inAlert={inAlert} onSelect={setSel} onStatus={onStatus} />
      )}

      <div className="ws__tools ops__tools" role="toolbar" aria-label="View">
        <SegmentedControl<"2d" | "3d"> label="Map view" variant="accent" value={view} onChange={setView} options={[{ value: "2d", label: "2D" }, { value: "3d", label: "3D" }]} />
        {view === "3d" && (
          <span className="ops__ground" role="status">
            {ground.error ? ground.error : ground.ground === "google" ? "Google Photorealistic 3D" : ground.ground === "terrain" ? (googleKey ? "Terrain" : "Public terrain · add a Google key for photorealistic 3D") : "Loading ground…"}
          </span>
        )}
      </div>

      <TopBar overlay>
        <TopBarItem icon="locate" label="Organization" value={org.name} />
        <TopBarItem label="Mode"><Chip tone="info" icon="radar">Simulation</Chip></TopBarItem>
        <TopBarItem icon="fleet" label="Scenario" value="Coastal survey day" />
        <TopBarItem label="Airborne" value={`${airborne} of ${MISSIONS.length}`} />
        <TopBarItem icon="warning" label="Alerts" value={String(alerts.length)} />
        <TopBarItem icon="clock" label="Scenario time"><time>{clockLabel(t)} UTC · {tPlus(t)}</time></TopBarItem>
      </TopBar>

      <div className="ws__left">
        <Panel title="Simulation" icon="radar" glow="success">
          <p className="ops__disclaimer"><Icon name="shield" size={16} />Simulated traffic for training. No aircraft are flying and nothing is sent to one.</p>
          <div className="ops__clock">
            <Button variant="primary" iconOnly icon={playing && !atEnd ? "pause" : "play"} label={playing && !atEnd ? "Pause simulation" : "Play simulation"} onClick={() => { if (atEnd) setT(0); setPlaying(!(playing && !atEnd)); }} />
            <div className="ops__time"><b>{tPlus(t)}</b><span>{clockLabel(t)} UTC</span></div>
            <SegmentedControl<Speed> label="Playback speed" variant="accent" value={speed} onChange={setSpeed} options={[{ value: "1", label: "1×" }, { value: "4", label: "4×" }, { value: "10", label: "10×" }]} />
          </div>
          <label className="ops__scrub">
            <span className="px-sr-only">Scenario time</span>
            <input type="range" min={0} max={SCENARIO_END_S} step={1} value={sec} aria-valuetext={`${tPlus(sec)}, ${clockLabel(sec)} UTC`} onChange={(e) => setT(Number(e.target.value))} />
          </label>
          <div className="ops__clockfoot">
            <Button variant="quiet" icon="undo" onClick={() => { setT(0); setPlaying(false); }}>Rewind</Button>
            <form action={opsRestart}>
              <input type="hidden" name="org" value={org.slug} />
              <input type="hidden" name="back" value={`/org/${org.slug}/operations?t=0&f=${sel}&r=${commands.length}-${sec}`} />
              <Button type="submit" variant="quiet" icon="refresh" disabled={!actor.canRespond || commands.length === 0}>Restart and clear {commands.length} responses</Button>
            </form>
          </div>
        </Panel>

        <Panel title="Flights" icon="fleet">
          <table className="px-table">
            <caption className="px-sr-only">Simulated flights and their state at {tPlus(t)}</caption>
            <thead className="px-sr-only"><tr><th>Flight</th><th>Aircraft</th><th>State</th><th>Battery</th></tr></thead>
            <tbody>
              {states.map((s) => (
                <RowTile
                  key={s.id}
                  label={`Select flight ${s.id}`}
                  selected={s.id === sel}
                  alert={inAlert.has(s.id)}
                  onSelect={() => { setSel(s.id); if (s.phase !== "blocked" && view === "2d") map.current?.flyTo(s.pos); }}
                  cells={[
                    <><Icon name="aircraft" size={18} />{s.id}</>,
                    <span key="a" className="px-cell-muted">{s.assetId}</span>,
                    <StatusDot key="p" tone={inAlert.has(s.id) ? "alert" : PHASE[s.phase].tone} label={PHASE[s.phase].label} />,
                    s.phase === "blocked" ? <span key="b" className="px-cell-small">—</span> : <span key="b" className="ops__bat"><MeterBar value={s.battery} tone={s.battery < 25 ? "alert" : "success"} label={`${s.id} battery ${s.battery.toFixed(0)} %`} />{s.battery.toFixed(0)}%</span>,
                  ]}
                />
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title={`Flight ${selected.id}`} icon="aircraft" glow={inAlert.has(selected.id) ? "alert" : undefined}>
          <dl className="ops__kv">
            <div><dt>Aircraft</dt><dd><Link href={`/org/${org.slug}/aircraft/${selected.assetId}/twin`}>{selected.assetId}</Link></dd></div>
            <div><dt>Mission</dt><dd>{mission.purpose} · {mission.area}</dd></div>
            <div><dt>State</dt><dd>{PHASE[selected.phase].label}{selected.rerouted ? " · on diversion" : ""}</dd></div>
            <div><dt>Altitude · speed</dt><dd>{selected.altM} m · {selected.speedMs} m/s</dd></div>
            <div><dt>Takes off</dt><dd>{clockLabel(mission.startS)} UTC</dd></div>
          </dl>
          {selected.phase === "blocked" ? (
            <p className="ops__blocked"><Icon name="warning" size={16} />Grounded: {selected.blockedReason}. <Link href={`/org/${org.slug}/maintenance`}>Open maintenance</Link></p>
          ) : (
            <div className="ops__actions" aria-label={`Responses for ${selected.id}`}>
              {(["hold", "resume", "reroute", "land"] as CommandKind[])
                .filter((k) => (k === "resume" ? selected.phase === "holding" : k === "hold" ? selected.phase === "airborne" || selected.phase === "returning" : k === "reroute" ? !!mission.reroute && !selected.rerouted && selected.phase !== "returning" : selected.phase !== "returning"))
                .filter(() => selected.phase !== "scheduled" && selected.phase !== "landed")
                .map((k) => respond(selected.id, k))}
              {(selected.phase === "scheduled" || selected.phase === "landed") && <p className="px-cell-muted">{selected.phase === "scheduled" ? "Responses are available once the flight is airborne." : "Flight complete."}</p>}
            </div>
          )}
          {!actor.canRespond && <p className="px-cell-muted ops__note">{actor.name} ({actor.roles}) can watch but not respond. Switch member in Admin or any module header.</p>}
        </Panel>
      </div>

      <div className="ops__right">
        <Panel title="Alerts" icon="warning" action={<Chip tone={alerts.length ? "alert" : "success"}>{alerts.length ? `${alerts.length} open` : "Clear"}</Chip>}>
          <AlertsLive alerts={alerts} />
          {alerts.length === 0 && <p className="px-cell-muted ops__empty">No conflicts, restrictions or battery issues in the next {LOOKAHEAD_S} s.</p>}
          <ul className="ops__alerts">
            {alerts.map((a) => (
              <li key={a.id} className={`ops__alert ops__alert--${a.severity}`}>
                <div className="ops__alerthead">
                  <StatusDot tone={a.severity === "warning" ? "alert" : "caution"} label={a.inS === 0 ? "Now" : `In ${a.inS} s`} />
                  <span className="px-cell-small">{a.kind === "separation" ? "Separation" : a.kind === "zone" ? "Airspace" : "Battery"}</span>
                </div>
                <p className="ops__alerttitle">{a.title}</p>
                <p className="px-cell-small">{a.detail}</p>
                <div className="ops__actions">{a.suggest.slice(0, 3).map((s) => respond(s.flightId, s.kind))}</div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Airspace" icon="ring">
          <ul className="ops__zones">
            {ZONES.map((z) => {
              const on = zoneActive(z, t);
              return (
                <li key={z.id}>
                  <StatusDot tone={on ? "alert" : "neutral"} label={on ? "Active" : z.activeFrom !== undefined && t < z.activeFrom ? `From ${clockLabel(z.activeFrom)}` : "Ended"} />
                  <span><b>{z.code}</b> {z.name}</span>
                  <span className="px-cell-small">{z.radiusM} m radius · to {z.ceilingM} m</span>
                </li>
              );
            })}
            <li><StatusDot tone="success" label="Rule" /><span>Separation</span><span className="px-cell-small">{SEP_H_M} m horizontal or 30 m vertical</span></li>
          </ul>
        </Panel>

        <Panel title="Response log" icon="logs">
          {commands.length === 0 ? <p className="px-cell-muted ops__empty">No responses yet. Each one is checked on the server and written to the audit log.</p> : (
            <ol className="ops__log">
              {[...commands].sort((a, b) => b.atS - a.atS).map((c) => (
                <li key={c.id} className={c.atS > t ? "is-future" : undefined}>
                  <span className="ops__logt">{tPlus(c.atS)}</span>
                  <span><b>{COMMAND_LABEL[c.kind]}</b> {c.flightId}</span>
                  <span className="px-cell-small">{people[c.by] ?? "Former member"}{c.atS > t ? " · not reached in replay" : ""}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      {view === "2d" && <div className="ws__controls ops__controls" role="toolbar" aria-label="Map controls" aria-orientation="vertical">
        <Compass bearing={bearing} size={72} onReset={() => map.current?.resetNorth()} />
        <div className="ctrl-stack">
          <Button iconOnly icon="zoom-in" label="Zoom in" onClick={() => map.current?.zoomIn()} />
          <Button iconOnly icon="zoom-out" label="Zoom out" onClick={() => map.current?.zoomOut()} />
          <Button iconOnly icon="locate" label={`Center on ${sel}`} onClick={() => map.current?.flyTo(selected.pos)} />
          <Button iconOnly icon="undo" label="Reset view" onClick={() => map.current?.home()} />
        </div>
      </div>}

      <fieldset className="ws__legend px-legend ops__legend">
        <legend className="px-sr-only">Map layers</legend>
        <LegendToggle icon="dash" label="Planned routes" checked={layers.routes} onChange={(v) => setLayers({ ...layers, routes: v })} />
        <LegendToggle icon="aircraft" label="Flown tracks" checked={layers.trails} onChange={(v) => setLayers({ ...layers, trails: v })} swatch="var(--ring-green)" />
        <LegendToggle icon="chevrons-right" label={`Next ${LOOKAHEAD_S} s`} checked={layers.ahead} onChange={(v) => setLayers({ ...layers, ahead: v })} />
        <LegendToggle icon="ring" label="Restrictions" checked={layers.zones} onChange={(v) => setLayers({ ...layers, zones: v })} swatch="var(--ring-orange)" />
        <LegendToggle icon="fleet" label="Labels" checked={layers.labels} onChange={(v) => setLayers({ ...layers, labels: v })} />
      </fieldset>

      {msg && msg !== dismissed && (
        <div className={`ws__notice ops__toast${flash.error ? " is-error" : ""}`} role={flash.error ? "alert" : "status"}>
          <Icon name={flash.error ? "warning" : "check"} size={18} /> {msg}
          <Button variant="quiet" iconOnly icon="close" label="Dismiss" onClick={() => setDismissed(msg)} />
        </div>
      )}
    </div>
  );
}

/** Announces alerts only when the set of open alerts changes, not every tick. */
function AlertsLive({ alerts }: { alerts: OpsAlert[] }) {
  const key = alerts.map((a) => `${a.id}:${a.severity}`).join("|");
  const text = useMemo(() => (key ? `${key.split("|").length} alerts: ${alerts.map((a) => a.title.replace(/ in \d+ s$/, "")).join("; ")}` : "No open alerts"), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <p className="px-sr-only" role="status" aria-live="polite">{text}</p>;
}

function Overlay({ v, states, ahead, trails, alerts, layers, t, sel, inAlert, onSelect }: {
  v: View; states: FlightState[]; ahead: FlightState[]; trails: [number, number][][]; alerts: OpsAlert[]; layers: Layers; t: number; sel: string;
  inAlert: Set<string>; onSelect: (id: string) => void;
}) {
  const P = v.project;
  const line = (pts: [number, number][]) => pts.map((p) => { const q = P(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(" ");
  const base = P(BASE);
  return (
    <svg className="ops__svg" aria-hidden="true">
      <defs>
        <marker id="ops-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="var(--ring-teal)" /></marker>
      </defs>
      {layers.zones && ZONES.map((z) => {
        const c = P(z.center), r = z.radiusM / v.mpp, on = zoneActive(z, t);
        return (
          <g key={z.id} className={`ops__zone${on ? " is-on" : ""}`}>
            <circle cx={c.x} cy={c.y} r={r} />
            <circle cx={c.x} cy={c.y} r={r + 7} className="ops__zonehalo" />
            {layers.labels && <text x={c.x} y={c.y - r - 14} textAnchor="middle">{z.code} · {on ? "NO-FLY" : z.activeFrom !== undefined && t < z.activeFrom ? `FROM ${clockLabel(z.activeFrom)}` : "ENDED"}</text>}
          </g>
        );
      })}
      <g className="ops__base"><rect x={base.x - 9} y={base.y - 9} width={18} height={18} rx={3} />{layers.labels && <text x={base.x + 14} y={base.y + 4}>BASE</text>}</g>
      {layers.routes && states.map((s) => s.phase !== "blocked" && (
        <polyline key={`r-${s.id}`} points={line(s.path)} className={`ops__route${s.rerouted ? " is-diverted" : ""}${s.id === sel ? " is-sel" : ""}`} />
      ))}
      {layers.trails && trails.map((tr, i) => tr.length > 1 && <polyline key={`t-${i}`} points={line([...tr, states[i]!.pos])} className={`ops__trail${inAlert.has(states[i]!.id) ? " is-alert" : ""}`} />)}
      {layers.ahead && states.map((s, i) => (s.phase === "airborne" || s.phase === "returning") && (
        <line key={`a-${s.id}`} {...(() => { const a = P(s.pos), b = P(ahead[i]!.pos); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }; })()} className="ops__ahead" markerEnd="url(#ops-arrow)" />
      ))}
      {alerts.filter((a) => a.kind === "separation").map((a) => {
        const [x, y] = a.flights.map((id) => P(states.find((s) => s.id === id)!.pos));
        return <g key={a.id} className={`ops__conflict ops__conflict--${a.severity}`}><line x1={x!.x} y1={x!.y} x2={y!.x} y2={y!.y} /><text x={(x!.x + y!.x) / 2} y={(x!.y + y!.y) / 2 - 8} textAnchor="middle">{a.inS ? `CONFLICT IN ${a.inS} s` : "LOSS OF SEPARATION"}</text></g>;
      })}
      {states.map((s) => {
        if (s.phase === "blocked" || s.phase === "scheduled") return null;
        const p = P(s.pos), rot = s.heading - v.bearing;
        const cls = s.phase === "landed" ? "is-landed" : inAlert.has(s.id) ? "is-alert" : s.phase === "holding" || s.phase === "returning" ? "is-hold" : "is-ok";
        return (
          <g key={s.id} className={`ops__ac ${cls}${s.id === sel ? " is-sel" : ""}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} onClick={() => onSelect(s.id)}>
            {s.phase === "holding" && <circle r={18} className="ops__holdring" />}
            <circle r={13} className="ops__achalo" />
            <path d="M0 -10 L7 8 L0 4 L-7 8 Z" transform={`rotate(${rot.toFixed(1)})`} />
            {layers.labels && (
              <g transform="translate(16 -10)">
                <rect width={s.phase === "landed" ? 82 : 112} height={20} rx={4} />
                <text x={7} y={14}>{s.id} · {s.phase === "landed" ? "LANDED" : `${s.altM} m · ${s.battery.toFixed(0)}%`}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
