"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  AssetCard, Button, Chip, Compass, HealthTile, Icon, LegendToggle, Panel, RowTile, SegmentedControl, StatusDot,
} from "@parallax/ui";
import {
  activity, aircraftFor, comparisonLinks, modelFor, recordHealth, studyAreasFor, type Aircraft, type Organization,
} from "@parallax/fixtures";
import { AircraftArt } from "./Art";
import { TopBar, TopBarItem, UtcClock } from "./Shell";
import { WorkspaceMap, type LayerVisibility, type MapHandle, type Viewport } from "./WorkspaceMap";

type LogFilter = "all" | "alerts" | "records" | "surveys";
const HOME = { center: [-117.7845, 33.5448] as [number, number], zoom: 15.4 };

const fmtTime = (iso: string) => iso.slice(11, 19);
const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export function Workspace({ org }: { org: Organization }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fleet = useMemo(() => aircraftFor(org.id), [org.id]);
  const areas = useMemo(() => studyAreasFor(org.id), [org.id]);

  const selectedAsset = params.get("aircraft") ?? fleet[0]?.assetId ?? "";
  const selectedArea = params.get("area") ?? "sa_104";
  const previewOpen = params.get("preview") !== "0";
  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [fleetFilter, setFleetFilter] = useState<"all" | "service" | "attention">("all");
  const [logFilter, setLogFilter] = useState<LogFilter>("all");
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [vp, setVp] = useState<Viewport>({ bearing: 0, pitch: 0, zoom: HOME.zoom });
  const [basemapError, setBasemapError] = useState<string | null>(null);
  const [vis, setVis] = useState<LayerVisibility>({ areas: true, links: true, coverage: true, labels: true });
  const map = useRef<MapHandle | null>(null);

  const selected = fleet.find((a) => a.assetId === selectedAsset) ?? fleet[0];
  const area = areas.find((a) => a.id === selectedArea);
  const visibleFleet = fleet.filter((a) => fleetFilter === "all" || (fleetFilter === "service" ? a.tone === "success" : a.tone !== "success"));
  const events = activity.filter((e) =>
    logFilter === "all" ? true : logFilter === "alerts" ? e.kind === "ALERT" : logFilter === "records" ? e.kind === "RECORD" : e.kind === "SURVEY",
  );
  const alertCount = activity.filter((e) => e.kind === "ALERT").length;

  return (
    <div className="ws">
      <WorkspaceMap
        areas={areas}
        links={comparisonLinks}
        selectedArea={selectedArea}
        visibility={vis}
        home={HOME}
        padding={{ top: 100, left: 470, right: previewOpen ? 560 : 40, bottom: 40 }}
        onSelectArea={(id) => setParam({ area: id })}
        onOpenArea={(id) => setParam({ area: id, preview: null })}
        onViewport={setVp}
        onReady={(h) => (map.current = h)}
        onBasemapError={setBasemapError}
      />

      <TopBar overlay>
        <TopBarItem icon="locate" label="Organization" value={org.name} />
        <TopBarItem icon="fleet" label="Fleet" value={org.fleet} />
        <TopBarItem label="Study area" value={area ? `${area.code} ${area.name}` : "None selected"} />
        <TopBarItem label="Layer" value="USGS imagery" />
        <TopBarItem label="Aircraft" value={`${fleet.length} registered`} />
        <TopBarItem icon="clock" label="UTC time"><UtcClock /></TopBarItem>
      </TopBar>

      <div className="ws__left">
        {selected && <SelectedAircraft a={selected} fleet={fleet} org={org.slug} onChange={(id) => setParam({ aircraft: id })} />}

        <Panel
          title="Fleet list"
          icon="fleet"
          action={
            <label className="quiet-select">
              <span className="px-sr-only">Filter fleet</span>
              <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value as typeof fleetFilter)}>
                <option value="all">Filter</option>
                <option value="service">In service</option>
                <option value="attention">Needs attention</option>
              </select>
              <Icon name="chevron-down" size={16} />
            </label>
          }
        >
          <table className="px-table">
            <caption className="px-sr-only">Fleet aircraft, {visibleFleet.length} shown</caption>
            <thead className="px-sr-only">
              <tr><th>Aircraft</th><th>Revision</th><th>Airframe hours</th><th>Status</th></tr>
            </thead>
            <tbody>
              {visibleFleet.length === 0 && (
                <tr><td colSpan={4} className="empty-row">No aircraft match this filter. <button type="button" className="linklike" onClick={() => setFleetFilter("all")}>Clear filter</button></td></tr>
              )}
              {visibleFleet.map((a) => (
                <RowTile
                  key={a.id}
                  label={`Select ${a.assetId}`}
                  selected={a.assetId === selected?.assetId}
                  onSelect={() => setParam({ aircraft: a.assetId })}
                  cells={[
                    <><Icon name="aircraft" size={18} />{a.assetId}</>,
                    <span key="r" className="px-cell-muted">{modelFor(a)?.revision}</span>,
                    <span key="h" className="px-cell-muted">{a.airframeHours.toLocaleString("en-US", { minimumFractionDigits: 1 })} h</span>,
                    <StatusDot key="s" tone={a.tone} label={a.statusLabel} />,
                  ]}
                />
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Record health" icon="health" action={<Link className="view-all" href={`/org/${org.slug}/aircraft`}>View all <Icon name="chevron-right" size={16} /></Link>}>
          <div className="health-grid">
            {recordHealth.map((h) => (
              <HealthTile key={h.id} label={h.label} value={h.value} tone={h.tone} onSelect={() => router.push(`/org/${org.slug}/aircraft?health=${h.id}`)} />
            ))}
          </div>
        </Panel>

        <Panel
          title="Activity"
          icon="warning"
          action={
            <SegmentedControl<LogFilter>
              label="Filter activity"
              value={logFilter}
              onChange={setLogFilter}
              options={[
                { value: "all", label: "All" },
                { value: "alerts", label: "Alerts", badge: alertCount, badgeLabel: `${alertCount} alerts` },
                { value: "records", label: "Records" },
                { value: "surveys", label: "Surveys" },
              ]}
            />
          }
        >
          <table className="px-table px-table--log">
            <caption className="px-sr-only">Activity, newest first</caption>
            <thead className="px-sr-only"><tr><th>Type</th><th>Time (UTC)</th><th>Subject</th><th>Detail</th></tr></thead>
            <tbody>
              {events.length === 0 && <tr><td colSpan={4} className="empty-row">No activity of this type in the last 7 days.</td></tr>}
              {events.map((e, i) => (
                <RowTile
                  key={e.id}
                  label={`${e.kind} ${e.assetId}`}
                  alert={e.kind === "ALERT" && i === 0}
                  faded={i === events.length - 1 && events.length > 3}
                  cells={[
                    <StatusDot key="k" tone={e.tone} label={e.kind} />,
                    <time key="t" dateTime={e.at}>{fmtTime(e.at)}</time>,
                    <span key="a" className="log-asset">{e.assetId}</span>,
                    <span key="x" className="px-cell-small" title={e.text}>{e.text}</span>,
                  ]}
                />
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="ws__tools" role="toolbar" aria-label="Map view">
        <div className="tool-well">
          <Button variant="quiet" iconOnly icon="undo" label="Reset view" onClick={() => { map.current?.home(); setMode("2d"); }} />
        </div>
        <SegmentedControl<"2d" | "3d">
          label="Map projection"
          variant="accent"
          value={mode}
          onChange={(m) => { setMode(m); map.current?.setPitch(m === "3d" ? 55 : 0); }}
          options={[{ value: "2d", label: "2D" }, { value: "3d", label: "3D" }]}
        />
      </div>

      <div className="ws__controls" role="toolbar" aria-label="Map controls" aria-orientation="vertical">
        <Compass bearing={vp.bearing} size={84} onReset={() => map.current?.resetNorth()} />
        <div className="ctrl-stack">
          <Button iconOnly icon="zoom-in" label="Zoom in" onClick={() => map.current?.zoomIn()} />
          <Button iconOnly icon="zoom-out" label="Zoom out" onClick={() => map.current?.zoomOut()} />
          <Button iconOnly icon="locate" label="Zoom to selected study area" disabled={!area} onClick={() => area && map.current?.flyTo(area.center)} />
          <Button iconOnly icon="layers" label={previewOpen ? "Hide acquisition preview" : "Show acquisition preview"} aria-pressed={previewOpen} onClick={() => setParam({ preview: previewOpen ? "0" : null })} />
        </div>
      </div>

      {previewOpen && area && <AcquisitionPreview area={area} bearing={vp.bearing} onClose={() => setParam({ preview: "0" })} />}

      {basemapError && (
        <div className="ws__notice" role="status">
          <Icon name="warning" size={18} /> {basemapError}
          <Button variant="secondary" onClick={() => location.reload()}>Retry layer</Button>
        </div>
      )}

      <fieldset className="ws__legend px-legend">
        <legend className="px-sr-only">Map layers</legend>
        <LegendToggle icon="fleet" label="Area labels" checked={vis.labels} onChange={(v) => setVis({ ...vis, labels: v })} />
        <LegendToggle icon="dash" label="Comparison links" checked={vis.links} onChange={(v) => setVis({ ...vis, links: v })} />
        <LegendToggle icon="square" label="Study areas" checked={vis.areas} onChange={(v) => setVis({ ...vis, areas: v })} swatch="var(--ring-orange)" />
        <LegendToggle icon="ring" label="Coverage rings" checked={vis.coverage} onChange={(v) => setVis({ ...vis, coverage: v })} />
      </fieldset>

      <nav className="ws__cards" aria-label="Aircraft quick access">
        {fleet.map((a) => {
          const m = modelFor(a);
          return (
            <AssetCard
              key={a.id}
              id={a.assetId}
              status={a.statusLabel}
              statusTone={a.tone}
              statusIcon={a.tone === "success" ? "play" : "pin"}
              image={<AircraftArt category={m?.category ?? "fixed-wing"} width={96} />}
              metric={`${a.recordCompleteness}%`}
              metricLabel={`Record completeness ${a.recordCompleteness}%`}
              signal={a.docCoverage}
              signalTone={a.docCoverage < 3 ? "alert" : "success"}
              href={`/org/${org.slug}/aircraft/${a.assetId}/twin`}
              selected={a.assetId === selected?.assetId}
            />
          );
        })}
      </nav>
    </div>
  );
}

function SelectedAircraft({ a, fleet, org, onChange }: { a: Aircraft; fleet: Aircraft[]; org: string; onChange: (id: string) => void }) {
  const m = modelFor(a);
  return (
    <Panel
      title="Selected aircraft"
      icon="fleet"
      glow="alert"
      action={
        <label className="chip-select">
          <span className="px-sr-only">Choose aircraft</span>
          <select value={a.assetId} onChange={(e) => onChange(e.target.value)}>
            {fleet.map((f) => <option key={f.id} value={f.assetId}>{f.assetId}</option>)}
          </select>
          <Icon name="chevron-down" size={16} />
        </label>
      }
    >
      <div className="selac">
        <Link href={`/org/${org}/aircraft/${a.assetId}/twin`} className="selac__art" aria-label={`Open ${a.assetId} digital twin`}>
          <AircraftArt category={m?.category ?? "fixed-wing"} width={128} />
        </Link>
        <div className="selac__body">
          <div className="selac__head">
            <span className="selac__id">{a.assetId}</span>
            <Chip tone="alert" icon="pin">{a.base}</Chip>
          </div>
          <dl className="selac__kv">
            <div><dt><Icon name="clock" size={16} />Airframe hours</dt><dd>{a.airframeHours.toLocaleString("en-US")} h</dd></div>
            <div><dt><Icon name="signal" size={16} />Records</dt><dd>{a.recordCompleteness}%</dd></div>
            <div><dt><Icon name="calendar" size={16} />Next inspection</dt><dd>{fmtDate(a.nextInspection)}</dd></div>
          </dl>
        </div>
      </div>
    </Panel>
  );
}

function AcquisitionPreview({ area, bearing, onClose }: { area: NonNullable<ReturnType<typeof studyAreasFor>[number]>; bearing: number; onClose: () => void }) {
  // 3×3 USGS tile mosaic at z16 around the study-area center (public-domain imagery).
  const z = 16;
  const n = 2 ** z;
  const [lon, lat] = area.center;
  const xt = ((lon + 180) / 360) * n;
  const yt = ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tx = Math.floor(xt), ty = Math.floor(yt);
  const elevTicks = [55, 50, 45, 40, 35, 30, 25, 20, 15];
  const slopeTicks = [14, 13, 12, 11, 10, 9, 8, 7, 6];
  const elev = 34.3, slope = 9.8;
  return (
    <section className="preview" aria-labelledby="preview-title">
      <header className="preview__head">
        <h2 id="preview-title" className="px-label"><Icon name="camera" size={18} />Acquisition preview · {area.code}</h2>
        <Button variant="quiet" iconOnly icon="close" label="Close acquisition preview" onClick={onClose} />
      </header>
      <div className="preview__frame">
        <div className="preview__img" style={{ transform: `translate(calc(-50% + ${(0.5 - (xt - tx)) * 300}px), calc(-50% + ${(0.5 - (yt - ty)) * 300}px))` }} aria-hidden="true">
          {[-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={`${dx}${dy}`} alt="" src={`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${ty + dy}/${tx + dx}`} />
          )))}
        </div>
        <svg className="preview__arc" viewBox="0 0 200 60" aria-hidden="true">
          <path d="M20 58 A90 90 0 0 1 180 58" fill="none" stroke="rgba(255,255,255,.5)" />
          {[-20, -10, 0, 10, 20].map((d) => {
            const a = ((d * 2.2 - 90) * Math.PI) / 180;
            return <text key={d} x={100 + Math.cos(a) * 74} y={98 + Math.sin(a) * 74} textAnchor="middle" className="preview__arctxt">{d}</text>;
          })}
          <path d="M6 -4 L0 6 L-6 -4Z" fill="var(--chart-green)" transform={`translate(${100 + Math.max(-60, Math.min(60, -bearing * 2))} 14)`} />
        </svg>
        <div className="tape tape--left" aria-hidden="true">
          {elevTicks.map((t) => <span key={t}>{t.toFixed(1)} –</span>)}
          <div className="tape__read"><small>ELEV<br />(m)</small><b>{elev}</b><Icon name="play" size={10} style={{ transform: "scaleX(-1)" }} /></div>
        </div>
        <div className="tape tape--right" aria-hidden="true">
          {slopeTicks.map((t) => <span key={t}>– {t}</span>)}
          <div className="tape__read"><Icon name="play" size={10} /><b>{slope}</b><small>SLOPE<br />(°)</small></div>
        </div>
        <span className="preview__cross" aria-hidden="true" />
      </div>
      <footer className="preview__foot">
        <dl>
          <div><dt>Source</dt><dd>USGS The National Map imagery</dd></div>
          <div><dt>Point value</dt><dd>{elev} m elevation · {slope}° slope <em>(fixture)</em></dd></div>
          <div><dt>Acquisitions</dt><dd>{area.acquisitions.join(" · ")}</dd></div>
        </dl>
        <Button variant="secondary" icon="survey" aria-disabled="true" title="Historical comparison arrives in increment 3">Save comparison</Button>
      </footer>
    </section>
  );
}
