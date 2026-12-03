import Link from "next/link";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { studyAreasFor } from "@parallax/fixtures";
import { AutoRefresh } from "@/components/mod/AutoRefresh";
import { Denied, Field, Flash, Hidden, ModuleHeader } from "@/components/mod/Module";
import { importCancel, importCreate, importPublish, importRetry, importReviewCrs } from "@/lib/actions";
import { PIPELINE, importPhase, type Phase } from "@/lib/domain";
import { fmtDate, pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

const TRANSIENT: Phase[] = ["uploading", "validating", "processing"];

export default async function Surveys({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const back = `/org/${ctx.org.slug}/surveys`;
  const now = ctx.now;
  const imports = ctx.db.imports.map((r) => ({ r, ...importPhase(r, now) }));
  const areas = studyAreasFor(ctx.org.id);
  const active = imports.some((i) => TRANSIENT.includes(i.phase));
  return (
    <div className="mod">
      <AutoRefresh active={active} />
      <ModuleHeader ctx={ctx} icon="survey" title="Surveys" back={back} sub="Survey projects, imports and published datasets. Imagery from USGS The National Map (public domain)." />
      <Flash sp={sp} />
      <div className="cards">
        {ctx.db.projects.map((p) => {
          const ds = ctx.db.datasets.filter((d) => d.projectId === p.id && d.status === "published");
          const ms = ctx.db.measurements.filter((m) => m.projectId === p.id);
          return (
            <Link key={p.id} href={`${back}/${p.id}`} className="px-panel card">
              <span className="px-label">{p.code}</span>
              <strong>{p.name}</strong>
              <span className="px-cell-muted">{p.areaIds.map((id) => areas.find((a) => a.id === id)?.code).filter(Boolean).join(", ")} · owner {ctx.nameOf(p.ownerId)}</span>
              <span className="card__stats"><span><b>{ds.length}</b> datasets</span><span><b>{ms.length}</b> measurements</span></span>
              <span className="card__cta">Open comparison and measurement →</span>
            </Link>
          );
        })}
      </div>

      <div className="mod__grid mod__grid--side">
        <Panel title="Imports" icon="jobs" action={active ? <Chip tone="info">Updating</Chip> : undefined}>
          <ul className="imports" aria-live="polite">
            {imports.map(({ r, phase, note }) => {
              const idx = PIPELINE.findIndex((s) => s.phase === phase);
              const proj = ctx.db.projects.find((p) => p.id === r.projectId);
              return (
                <li key={r.id} className={`import import--${phase}`}>
                  <div className="import__head">
                    <strong className="mono">{r.fileName}</strong>
                    <span className="px-cell-muted">{r.format} · {(r.bytes / 1048576).toFixed(1)} MB · {proj?.code} · {fmtDate(r.createdAt)}</span>
                    <StatusDot tone={phase === "failed" || phase === "quarantined" ? "alert" : phase === "published" || phase === "ready" ? "success" : phase === "canceled" ? "neutral" : "info"} label={phase === "quarantined" ? "Needs review" : phase.charAt(0).toUpperCase() + phase.slice(1)} />
                  </div>
                  <ol className="stepper" aria-label={`Pipeline for ${r.fileName}`}>
                    {PIPELINE.map((s, i) => (
                      <li key={s.phase} className={i < idx || phase === "published" ? "is-done" : i === idx ? (phase === "quarantined" ? "is-blocked" : "is-on") : ""} aria-current={i === idx ? "step" : undefined}>{s.label}</li>
                    ))}
                  </ol>
                  <p className="import__note">{note}</p>
                  <div className="import__actions">
                    {phase === "quarantined" && (ctx.can("update") ? (
                      <form action={importReviewCrs} className="inline-form">
                        <Hidden ctx={ctx} back={back} id={r.id} />
                        <label htmlFor={`crs-${r.id}`}>Horizontal CRS</label>
                        <input id={`crs-${r.id}`} name="crs" placeholder="EPSG:26911" pattern="EPSG:\d{4,5}" required />
                        <button className="px-btn px-btn--primary" type="submit">Confirm and continue</button>
                      </form>
                    ) : <Denied why="A survey analyst must review the coordinate reference." />)}
                    {phase === "ready" && (ctx.can("publish") ? (
                      <form action={importPublish}><Hidden ctx={ctx} back={back} id={r.id} /><button className="px-btn px-btn--primary" type="submit">Publish as dataset</button></form>
                    ) : <Denied why="Your role cannot publish datasets." />)}
                    {phase === "failed" && r.checksumOk && ctx.can("update") && (
                      <form action={importRetry}><Hidden ctx={ctx} back={back} id={r.id} /><button className="px-btn px-btn--secondary" type="submit">Retry derivative build</button></form>
                    )}
                    {!["published", "canceled"].includes(phase) && ctx.can("update") && (
                      <form action={importCancel}><Hidden ctx={ctx} back={back} id={r.id} /><button className="px-btn px-btn--quiet" type="submit">Cancel import</button></form>
                    )}
                    {r.crs && <Chip tone="neutral">{r.crs}</Chip>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="New import" icon="refresh">
          {ctx.can("create") ? (
            <form action={importCreate} className="mod__form">
              <Hidden ctx={ctx} back={back} idem />
              <Field label="Project" htmlFor="project"><select id="project" name="project">{ctx.db.projects.map((p) => <option key={p.id} value={p.id}>{p.code} {p.name}</option>)}</select></Field>
              <Field label="File name" htmlFor="file" hint="Fixture upload: name a .tif, .las, .laz, .geojson or .gpkg file. Include “corrupt” to rehearse a failed build."><input id="file" name="file" required placeholder="bluff_ortho_2025.tif" aria-describedby="file-hint" /></Field>
              <Field label="Format" htmlFor="format"><select id="format" name="format"><option>GeoTIFF</option><option>LAS</option><option>LAZ</option><option>GeoJSON</option><option>GeoPackage</option></select></Field>
              <Field label="Size (MB)" htmlFor="mb"><input id="mb" name="mb" type="number" min={1} defaultValue={24} /></Field>
              <Field label="Dataset name" htmlFor="name"><input id="name" name="name" /></Field>
              <Field label="Capture date" htmlFor="captured"><input id="captured" name="captured" type="date" /></Field>
              <Field label="CRS" htmlFor="crs" hint="Leave blank if the file does not declare one; the import will pause for review."><input id="crs" name="crs" placeholder="EPSG:26911" aria-describedby="crs-hint" /></Field>
              <Field label="License" htmlFor="license"><input id="license" name="license" required defaultValue="Public domain (USGS)" /></Field>
              <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit">Start import</button></div>
            </form>
          ) : <Denied why="Your role cannot import survey data." />}
        </Panel>
      </div>

      <Panel title="Dataset catalog" icon="layers">
        <table className="px-table">
          <caption className="px-sr-only">Datasets</caption>
          <thead><tr><th scope="col">Dataset</th><th scope="col">Version</th><th scope="col">Type</th><th scope="col">Captured</th><th scope="col">CRS</th><th scope="col">Resolution</th><th scope="col">License</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {ctx.db.datasets.map((d) => (
              <tr key={d.id} className="px-row">
                <th scope="row">{d.name}</th><td>v{d.version}</td><td>{d.type}</td><td>{d.captureDate}</td><td className="mono">{d.crs}{d.vdatum ? ` + ${d.vdatum}` : ""}</td><td>{d.resolution}</td><td className="px-cell-muted">{d.license}</td>
                <td><StatusDot tone={d.status === "published" ? "success" : "neutral"} label={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
