import Link from "next/link";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { modelFor, modelRevisions } from "@parallax/fixtures";
import { AircraftArt } from "@/components/Art";
import { Denied, Field, Flash, Hidden, ModuleHeader } from "@/components/mod/Module";
import { aircraftEdit, aircraftImport, aircraftRegister } from "@/lib/actions";
import { CSV_HEADER, fleetOf } from "@/lib/fleet";
import { one } from "@/lib/flash";
import { pageCtx } from "@/lib/page";

const SAMPLE = `${CSV_HEADER}\nPX-1030,PX-210 Rev C,Hangar 1,0,2027-03-01,2027-12-31`;

export default async function AircraftRegistry({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const base = `/org/${ctx.org.slug}/aircraft`;
  const fleet = fleetOf(ctx.db, ctx.org.id).sort((a, b) => a.assetId.localeCompare(b.assetId));
  const editing = fleet.find((a) => a.assetId === one(sp.edit));
  const back = editing ? `${base}?edit=${editing.assetId}` : base;
  const inService = fleet.filter((a) => a.tone === "success").length;
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="fleet" title="Aircraft" back={back}
        sub={`${fleet.length} aircraft registered in ${ctx.org.name}, ${inService} in service. Status follows the lifecycle state, inspection due date and certificate expiry.`} />
      <Flash sp={sp} />
      <div className="mod__grid mod__grid--side">
        <Panel title="Registry" icon="fleet">
          <table className="px-table registry__table">
            <caption className="px-sr-only">Registered aircraft</caption>
            <thead>
              <tr><th scope="col">Aircraft</th><th scope="col">Model</th><th scope="col">Hours</th><th scope="col">Next inspection</th><th scope="col">Base</th><th scope="col">Status</th><th scope="col"><span className="px-sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {fleet.map((a) => {
                const m = modelFor(a);
                return (
                  <tr key={a.id} className={`px-row${a.assetId === editing?.assetId ? " is-selected" : ""}${a.status === "retired" ? " px-row--faded" : ""}`}>
                    <th scope="row">
                      <Link className="px-row__btn" href={`${base}/${a.assetId}/twin`}>
                        <AircraftArt category={m?.category ?? "fixed-wing"} width={40} />{a.assetId}
                      </Link>
                    </th>
                    <td>{m?.family} <span className="px-cell-muted">{m?.revision}</span></td>
                    <td>{a.airframeHours.toLocaleString("en-US")} h</td>
                    <td>{a.nextInspection}</td>
                    <td><Chip tone="neutral" icon="pin">{a.base}</Chip></td>
                    <td><StatusDot tone={a.tone} label={a.statusLabel} /></td>
                    <td><Link className="linklike" href={`${base}?edit=${a.assetId}`} aria-label={`Edit ${a.assetId}`}>Edit</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
        <div className="mod__stack">
          {editing ? (
            <Panel title={`Edit ${editing.assetId}`} icon="doc" action={<Link className="linklike" href={base}>Close</Link>}>
              {!ctx.can("update") ? <Denied why="Your role can view the registry but not change it." /> : editing.status === "retired" ? <Denied why={`${editing.assetId} is retired; its registry entry is read-only.`} /> : (
                <form action={aircraftEdit} className="mod__form">
                  <Hidden ctx={ctx} back={back} extra={{ assetId: editing.assetId }} />
                  <Field label="Status" htmlFor="status">
                    <select id="status" name="status" defaultValue={editing.status === "draft" ? "active" : editing.status}>
                      <option value="active">Active</option><option value="inactive">Out of service</option><option value="retired">Retired (final)</option>
                    </select>
                  </Field>
                  <Field label="Base" htmlFor="base"><input id="base" name="base" defaultValue={editing.base} required minLength={2} maxLength={40} /></Field>
                  <Field label="Airframe hours" htmlFor="hours" hint="Hours can only go up."><input id="hours" name="hours" type="number" step="0.1" min={editing.airframeHours} defaultValue={editing.airframeHours} required aria-describedby="hours-hint" /></Field>
                  <Field label="Next inspection" htmlFor="nextInspection"><input id="nextInspection" name="nextInspection" type="date" defaultValue={editing.nextInspection} required /></Field>
                  <Field label="Certificate expiry" htmlFor="certificateExpiry"><input id="certificateExpiry" name="certificateExpiry" type="date" defaultValue={editing.certificateExpiry} required /></Field>
                  <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit">Save changes</button></div>
                </form>
              )}
            </Panel>
          ) : (
            <Panel title="Register aircraft" icon="fleet">
              {!ctx.can("create") ? <Denied why="Your role can view the registry but not add aircraft." /> : (
                <form action={aircraftRegister} className="mod__form">
                  <Hidden ctx={ctx} back={base} idem />
                  <Field label="Aircraft ID" htmlFor="assetId" hint="Two letters, a hyphen and four digits."><input id="assetId" name="assetId" required pattern="[A-Za-z]{2}-\d{4}" placeholder="PX-1030" aria-describedby="assetId-hint" /></Field>
                  <Field label="Model" htmlFor="model">
                    <select id="model" name="model">{modelRevisions.map((m) => <option key={m.id} value={m.id}>{m.family} {m.revision}</option>)}</select>
                  </Field>
                  <Field label="Base" htmlFor="base"><input id="base" name="base" required minLength={2} maxLength={40} placeholder="Hangar 1" /></Field>
                  <Field label="Airframe hours" htmlFor="hours"><input id="hours" name="hours" type="number" step="0.1" min={0} defaultValue={0} /></Field>
                  <Field label="Next inspection" htmlFor="nextInspection"><input id="nextInspection" name="nextInspection" type="date" required /></Field>
                  <Field label="Certificate expiry" htmlFor="certificateExpiry"><input id="certificateExpiry" name="certificateExpiry" type="date" required /></Field>
                  <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit">Register</button></div>
                </form>
              )}
            </Panel>
          )}
          <Panel title="Import from CSV" icon="logs">
            {!ctx.can("create") ? <Denied why="Your role can't import aircraft." /> : (
              <form action={aircraftImport} className="mod__form">
                <Hidden ctx={ctx} back={back} idem />
                <Field label="Rows" htmlFor="csv" hint="One aircraft per line. Aircraft already registered are skipped; any invalid row cancels the whole import.">
                  <textarea id="csv" name="csv" rows={4} required defaultValue={SAMPLE} aria-describedby="csv-hint" className="mono" />
                </Field>
                <div className="mod__actions"><button className="px-btn px-btn--secondary" type="submit">Import</button></div>
              </form>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
