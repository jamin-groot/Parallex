import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, Icon, Panel, StatusDot } from "@parallax/ui";
import { aircraftFor, findOrg, modelFor } from "@parallax/fixtures";
import { AircraftArt } from "@/components/Art";

export default async function AircraftRegistry({ params }: { params: Promise<{ org: string }> }) {
  const org = findOrg((await params).org);
  if (!org) notFound();
  const fleet = aircraftFor(org.id);
  return (
    <div className="registry">
      <header className="registry__head">
        <h1>Aircraft</h1>
        <p>{fleet.length} aircraft in {org.name}. Showing fixture data.</p>
      </header>
      <Panel title="Registry" icon="fleet">
        <table className="px-table registry__table">
          <caption className="px-sr-only">Registered aircraft</caption>
          <thead>
            <tr><th scope="col">Aircraft</th><th scope="col">Model</th><th scope="col">Category</th><th scope="col">Airframe hours</th><th scope="col">Next inspection</th><th scope="col">Base</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {fleet.map((a) => {
              const m = modelFor(a);
              return (
                <tr key={a.id} className="px-row">
                  <th scope="row">
                    <Link className="px-row__btn" href={`/org/${org.slug}/aircraft/${a.assetId}/twin`}>
                      <AircraftArt category={m?.category ?? "fixed-wing"} width={44} />{a.assetId}
                    </Link>
                  </th>
                  <td>{m?.family} <span className="px-cell-muted">{m?.revision}</span></td>
                  <td className="px-cell-muted">{m?.category}</td>
                  <td>{a.airframeHours.toLocaleString("en-US")} h</td>
                  <td>{a.nextInspection}</td>
                  <td><Chip tone="neutral" icon="pin">{a.base}</Chip></td>
                  <td><StatusDot tone={a.tone} label={a.statusLabel} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
      <p className="registry__note"><Icon name="warning" size={16} /> Register, import and edit flows arrive with the persisted registry API (increment 2).</p>
    </div>
  );
}
