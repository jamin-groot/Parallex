import { notFound } from "next/navigation";
import { Panel } from "@parallax/ui";
import { studyAreasFor } from "@parallax/fixtures";
import { Flash, ModuleHeader } from "@/components/mod/Module";
import { SurveyCompare } from "@/components/mod/SurveyCompare";
import { measurementSave } from "@/lib/actions";
import { fmtDate, pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Project({ params, searchParams }: { params: Promise<{ org: string; project: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const { project } = await params;
  const p = ctx.db.projects.find((x) => x.id === project);
  if (!p) notFound();
  const back = `/org/${ctx.org.slug}/surveys/${p.id}`;
  const areas = studyAreasFor(ctx.org.id).filter((a) => p.areaIds.includes(a.id));
  const center = areas[0]?.center ?? [-117.7845, 33.5448];
  const ms = ctx.db.measurements.filter((m) => m.projectId === p.id);
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="survey" title={`${p.code} · ${p.name}`} back={back} crumbs={[{ href: `/org/${ctx.org.slug}/surveys`, label: "Surveys" }]} ask={{ project: p.id }}
        sub={`Study areas ${areas.map((a) => `${a.code} ${a.name}`).join(", ")}`} />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--compare">
        <Panel title="Compare acquisitions" icon="layers">
          <SurveyCompare center={center} left={{ svc: "USGSTopo", label: "USGS topographic" }} right={{ svc: "USGSImageryOnly", label: "USGS orthoimagery" }}
            action={measurementSave} hidden={{ org: ctx.org.slug, back, project: p.id, idem: ctx.idem() }} />
          {!ctx.can("create") && <p className="px-cell-muted">Your role can compare acquisitions but not save measurements.</p>}
        </Panel>
        <Panel title={`Measurements · ${ms.length}`} icon="ring">
          <table className="px-table">
            <caption className="px-sr-only">Saved measurements</caption>
            <thead><tr><th scope="col">Label</th><th scope="col">Length</th><th scope="col">Method</th></tr></thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.id} className="px-row">
                  <th scope="row">{m.label}<br /><span className="px-cell-muted">{ctx.nameOf(m.authorId)} · {fmtDate(m.createdAt)}</span></th>
                  <td><strong>{m.value.toLocaleString("en-US")} {m.units}</strong><br /><span className="px-cell-muted">{m.uncertainty}</span></td>
                  <td className="px-cell-muted">{m.method}<br />{m.ellipsoid}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-cell-muted mod__note">Lengths are geodesic on the WGS 84 ellipsoid, computed on the server from the stored coordinates. The method and inputs are kept with each result.</p>
        </Panel>
      </div>
    </div>
  );
}
