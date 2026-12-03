"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import {
  AreaLineChart, Button, Chip, Compass, HeatBars, Icon, ModuleCard, SectionLabel, SegmentMeter,
  SegmentedControl, Sparkline, SparkBars, StatGrid, StatusList, StripedBarChart,
} from "@parallax/ui";
import { modelFor, px210Components, type Aircraft, type ComponentNode, type Organization } from "@parallax/fixtures";
import { AircraftArt, BatteryArt, PropulsionArt } from "./Art";
import { TopBar, TopBarItem, UtcClock } from "./Shell";
import { NAMED_VIEWS, hasWebGL, type CameraState } from "./twinCamera";

const TwinViewer = dynamic(() => import("./TwinViewer").then((m) => m.TwinViewer), {
  ssr: false,
  loading: () => <div className="twin__loading" role="status">Loading model preview…</div>,
});

type View = "3d" | "system" | "schematic";
const noopSubscribe = () => () => {};
const flat = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((n) => [n, ...flat(n.children ?? [])]);

export function TwinScreen({ org, aircraft: a }: { org: Organization; aircraft: Aircraft }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const all = useMemo(() => flat(px210Components), []);
  const selectedId = params.get("component") ?? "cmp_bat";
  const selected = all.find((c) => c.id === selectedId) ?? all[0]!;
  const model = modelFor(a);

  const [view, setView] = useState<View>("3d");
  const [cam, setCam] = useState<CameraState>(NAMED_VIEWS.isometric!);
  const [isolate, setIsolate] = useState(false);
  const [lost, setLost] = useState(false);
  const support = useSyncExternalStore<"ok" | "none" | "unknown">(noopSubscribe, () => (hasWebGL() ? "ok" : "none"), () => "unknown");
  const gl: "unknown" | "ok" | "none" | "lost" = lost ? "lost" : support;
  const [announce, setAnnounce] = useState("");


  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams(params.toString());
      next.set("component", id);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
      const c = all.find((x) => x.id === id);
      if (c) setAnnounce(`Selected ${c.name}`);
    },
    [all, params, pathname, router],
  );
  const selectNode = useCallback((node: string) => {
    const c = all.find((x) => x.node === node);
    if (c) select(c.id);
  }, [all, select]);

  const warn = all.filter((c) => c.status === "Warn");
  const statusItems = [
    { id: "cmp_fus", label: "Airframe integrity", status: "Nominal", tone: "success" as const },
    ...warn.map((c) => ({ id: c.id, label: c.name, status: "Warn", tone: "alert" as const })),
  ];

  return (
    <div className="twin">
      <TopBar leading={<Link href={`/org/${org.slug}/aircraft`} className="px-btn px-btn--icon topbar__menu" aria-label="Back to the aircraft registry" title="Back to the aircraft registry"><Icon name="fleet" size={20} /></Link>}>
        <TopBarItem icon="locate" label="Aircraft" value={a.assetId} />
        <TopBarItem icon="clock" label="UTC time"><UtcClock /></TopBarItem>
        <TopBarItem label="Document set"><Chip tone="success" icon="play">{model?.revision} approved</Chip></TopBarItem>
        <TopBarItem label="Record activity · 30 days"><span className="topbar__spark"><SparkBars data={[3, 5, 4, 6, 7, 5, 8, 6, 9, 7, 6, 8, 10, 7, 9, 8, 6, 9, 11, 8, 7, 9, 6, 8]} alertTail={0} width={130} height={26} label="Record activity per day, last 24 days" /></span></TopBarItem>
        <TopBarItem label="Review"><Chip tone="success">No open returns</Chip></TopBarItem>
        <TopBarItem label="Certificate"><Chip tone={a.tone === "alert" ? "alert" : "success"}>{a.tone === "alert" ? "Expiring" : "Valid"}</Chip></TopBarItem>
        <TopBarItem icon="signal" label="Airframe hours" value={`${a.airframeHours.toLocaleString("en-US")} h`} />
      </TopBar>

      <div className="twin__grid">
        <aside className="twin__left" aria-label="Configuration status">
          <h1 className="twin__title">Airframe configuration status</h1>
          <p className="twin__subtitle">Recorded inspections &amp; document health</p>

          <SectionLabel icon="health">Record readiness</SectionLabel>
          <SegmentMeter value={85} label="Record readiness" />

          <div className="twin__statuslist" role="group" aria-label="Component status">
            <StatusList items={statusItems} />
            <ul className="px-sr-only">
              {statusItems.map((s) => <li key={s.id}><button type="button" onClick={() => select(s.id)}>Select {s.label}</button></li>)}
            </ul>
          </div>

          <div className="twin__chartlabel">
            <SectionLabel icon="camera">Inspection coverage</SectionLabel>
            <span className="twin__chartvalue">65 %</span>
          </div>
          <StripedBarChart
            yLabel="Coverage (%)"
            caption="Inspection coverage by airframe zone, last 12 months"
            data={[{ label: "WING", value: 82 }, { label: "FUSELAGE", value: 64 }, { label: "EMPENNAGE", value: 42 }]}
          />
        </aside>

        <section className="twin__center" aria-label="Digital twin">
          <div className="twin__head">
            <div className="twin__ident">
              <span>{a.assetId}-{model?.revision.replace("Rev ", "R")}</span>
              <span>{model?.title.toUpperCase()}</span>
            </div>
            <SegmentedControl<View>
              label="Model view"
              variant="outline"
              value={view}
              onChange={setView}
              options={[
                { value: "3d", label: "3D view", icon: "cube" },
                { value: "system", label: "System", icon: "cursor" },
                { value: "schematic", label: "Schematic", icon: "schematic" },
              ]}
            />
          </div>

          <a href="#after-twin" className="skip-link">Skip 3D viewer</a>
          <div className="twin__stage">
            {view === "3d" && gl === "ok" && (
              <TwinViewer
                label={`${a.assetId} ${model?.family} wireframe model`}
                selectedNode={selected.node}
                isolate={isolate}
                cam={cam}
                onCamera={setCam}
                onSelectNode={selectNode}
                onContextLost={() => setLost(true)}
              />
            )}
            {view === "3d" && (gl === "none" || gl === "lost") && (
              <div className="twin__fallback" role="alert">
                <AircraftArt category={model?.category ?? "fixed-wing"} width={260} />
                <p>{gl === "lost" ? "The 3D viewer lost its graphics context." : "3D viewing is unavailable on this device."} The component list and records remain available.</p>
                {gl === "lost" && <Button onClick={() => setLost(false)}>Reload viewer</Button>}
                <Button variant="quiet" onClick={() => setView("system")}>Open component list</Button>
              </div>
            )}
            {view === "system" && <ComponentTree nodes={px210Components} selectedId={selected.id} onSelect={select} />}
            {view === "schematic" && (
              <div className="twin__fallback" role="status">
                <Icon name="schematic" size={32} />
                <p>Schematic view is unavailable: manifest {model?.revision} has no schematic layer. Use 3D view or the component list.</p>
              </div>
            )}
          </div>

          <div className="twin__viewbar" role="toolbar" aria-label="Viewer controls">
            {Object.keys(NAMED_VIEWS).map((k) => (
              <Button key={k} variant="secondary" onClick={() => setCam(NAMED_VIEWS[k]!)} disabled={view !== "3d"}>{k[0]!.toUpperCase() + k.slice(1)}</Button>
            ))}
            <Button variant="secondary" icon="eye" aria-pressed={isolate} onClick={() => setIsolate(!isolate)} disabled={view !== "3d"}>
              {isolate ? "Exit isolate" : "Isolate component"}
            </Button>
            <Button variant="secondary" icon="undo" onClick={() => { setCam(NAMED_VIEWS.isometric!); setIsolate(false); }}>Reset view</Button>
          </div>
          <p className="px-sr-only" aria-live="polite">{announce}</p>
          <span id="after-twin" tabIndex={-1} />
        </section>

        <aside className="twin__right" aria-label="Records">
          <SectionLabel icon="analytics">Utilization history</SectionLabel>
          <AreaLineChart
            yLabel="h/wk"
            yTicks={[0, 5, 10, 15]}
            xLabels={["SEP", "OCT", "NOV", "DEC"]}
            caption="Recorded flight hours per week, September to December 2026"
            data={[9, 7.5, 8, 6.5, 7.8, 7, 6.4, 7.2, 6.6, 9.5, 10.5, 9.8, 12, 12.6, 11.8, 13.4, 13]}
            aside={
              <>
                <div className="aside-stat"><span>This month</span><b>13.0 <small>h</small></b></div>
                <div className="aside-stat"><span>Last month</span><b>9.8 <small>h</small></b></div>
              </>
            }
          />

          <SectionLabel icon="shield">Documentation</SectionLabel>
          <div className="doc-tiles">
            <div className="doc-tile"><Icon name="doc" size={18} /><span>Manual</span><b>REV 7</b></div>
            <div className="doc-tile"><Icon name="signal" size={18} /><span>Approval</span><b className="px-tone--success">APPROVED</b></div>
            <div className="doc-tile"><Icon name="clock" size={18} /><span>Comments</span><b>3 open</b></div>
          </div>

          <SectionLabel icon="cube">Component detail</SectionLabel>
          <div className="compdetail">
            <dl className="compdetail__kv">
              <div><dt>Component</dt><dd>{selected.name}</dd></div>
              <div><dt>Status</dt><dd><Chip tone={selected.status === "Warn" ? "alert" : "success"} icon="play">{selected.status}</Chip></dd></div>
              <div><dt>System</dt><dd>{selected.system}</dd></div>
              <div><dt>Scene node</dt><dd className="mono">{selected.node}</dd></div>
            </dl>
            <Compass bearing={-cam.azimuth - 90} size={100} />
          </div>
        </aside>
      </div>

      <div className="twin__modules">
        <div>
          <SectionLabel icon="battery" as="h3">Battery module</SectionLabel>
          <ModuleCard label="Battery module BT-01" className="mod-battery">
            <div>
              <div className="mod-big">84.2 %</div>
              <div className="mod-caption">State of health</div>
              <StatGrid items={[{ label: "Cycles", value: "212" }, { label: "Capacity", value: "22.8 Ah" }, { label: "Last service", value: "14 Nov" }, { label: "Temp. limit", value: "45 °C" }]} />
            </div>
            <button type="button" className="mod-art" onClick={() => select("cmp_bat")} aria-label="Select battery module BT-01 in model">
              <BatteryArt />
              <span className="mod-art__id"><b>PX-BT-01</b><small>Battery system</small></span>
            </button>
          </ModuleCard>
        </div>
        <div>
          <SectionLabel as="h3">&nbsp;</SectionLabel>
          <ModuleCard label="Inspection interval">
            <div className="mod-interval">
              <div><span className="mod-caption">Remaining to<br />next inspection</span><b className="mod-green">41.4 h</b></div>
              <Sparkline data={[5, 6, 5.5, 7, 6, 8, 7.5, 9, 8, 7, 8.5, 7.8, 9]} tone="success" area width={140} height={40} label="Hours flown per week since last inspection" />
            </div>
            <dl className="mod-kv">
              <div><dt>Interval</dt><dd>100 h</dd></div>
              <div><dt>Hours since</dt><dd>58.6 h</dd></div>
              <div><dt>Due date</dt><dd>11 Dec 2026</dd></div>
              <div><dt>Inspection status</dt><dd><Chip tone="success">On schedule</Chip></dd></div>
            </dl>
          </ModuleCard>
        </div>
        <div>
          <SectionLabel icon="motor" as="h3">Propulsion unit</SectionLabel>
          <ModuleCard label="Propulsion unit PU-2" className="mod-prop">
            <button type="button" className="mod-propart" onClick={() => select("cmp_prop")} aria-label="Select propulsion unit PU-2 in model"><PropulsionArt /></button>
            <dl className="mod-kv mod-kv--overlay">
              <div><dt>Rated RPM</dt><dd>3,600</dd></div>
              <div><dt>Rated power</dt><dd>19.1 kW</dd></div>
            </dl>
          </ModuleCard>
        </div>
        <div>
          <SectionLabel as="h3">&nbsp;</SectionLabel>
          <ModuleCard label="Recorded test-cell temperature" className="mod-heat">
            <div className="mod-heat__head">
              <div><span className="mod-caption">Test-cell run · 14 Nov</span><Chip tone="success">Within limits</Chip></div>
              <div className="mod-heat__peak"><span className="mod-caption">Peak</span><b>88 °C</b></div>
            </div>
            <HeatBars
              yLabel="Temp (°C)"
              caption="Recorded motor temperature during test-cell run, 14 November 2026"
              xLabels={["14:00", "14:15", "14:30", "14:45", "15:00"]}
              data={[28, 32, 30, 35, 38, 34, 41, 45, 47, 52, 58, 62, 66, 72, 75, 78, 82, 86, 88, 84, 80, 74, 66, 58, 52, 46, 40, 36, 42, 38, 44, 40, 36, 33, 38, 41, 37, 35, 40, 43, 38, 34, 31, 29]}
            />
          </ModuleCard>
        </div>
      </div>

      <nav className="twin__crumbs" aria-label="Breadcrumb">
        <Link href={`/org/${org.slug}/workspace?aircraft=${a.assetId}`}>Workspace</Link> / <Link href={`/org/${org.slug}/aircraft`}>Aircraft</Link> / <span aria-current="page">{a.assetId} twin</span>
      </nav>
    </div>
  );
}

function ComponentTree({ nodes, selectedId, onSelect }: { nodes: ComponentNode[]; selectedId: string; onSelect: (id: string) => void }) {
  const render = (ns: ComponentNode[], depth: number) => (
    <ul role={depth === 0 ? "tree" : "group"} aria-label={depth === 0 ? "Components" : undefined} className="ctree">
      {ns.map((n) => (
        <li key={n.id} role="treeitem" aria-selected={n.id === selectedId} aria-expanded={n.children ? true : undefined}>
          <button type="button" className={`ctree__btn${n.id === selectedId ? " is-selected" : ""}`} style={{ paddingLeft: 12 + depth * 20 }} onClick={() => onSelect(n.id)}>
            <span className={`px-dot px-dot--${n.status === "Warn" ? "alert" : "success"}`} aria-hidden="true" />
            {n.name}
            <span className="ctree__meta">{n.system} · {n.status}</span>
          </button>
          {n.children && render(n.children, depth + 1)}
        </li>
      ))}
    </ul>
  );
  return <div className="ctree__wrap">{render(nodes, 0)}</div>;
}
