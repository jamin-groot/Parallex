import { Panel } from "@parallax/ui";
import { pageCtx } from "@/lib/page";
import { one, type SearchParams } from "@/lib/flash";
import { MISSIONS, SCENARIO_END_S } from "@/lib/ops";
import { dispatchBlocks } from "@/lib/opsServer";
import { OpsConsole } from "@/components/OpsConsole";

/** Simulated live operations for the organization's own fleet (ADR 0004). Nothing here reaches a real aircraft. */
export default async function OperationsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const blocks = dispatchBlocks(ctx.db, ctx.org.id);
  const hasScenario = MISSIONS.some((m) => !blocks[m.id]?.startsWith("Aircraft is not registered"));
  const t0 = Math.max(0, Math.min(SCENARIO_END_S, Number(one(sp.t) ?? 0) || 0));
  if (!hasScenario) {
    return (
      <div className="ops--empty">
        <h1 className="px-sr-only">{ctx.org.name} simulated operations</h1>
        <Panel title="Operations simulation" icon="radar">
          <p className="px-cell-muted">There is no simulated scenario for {ctx.org.name} yet.</p>
        </Panel>
      </div>
    );
  }
  return (
    <>
      <h1 className="px-sr-only">{ctx.org.name} simulated operations</h1>
      <OpsConsole
        key={one(sp.r) ?? "run"}
        org={{ slug: ctx.org.slug, name: ctx.org.name, fleet: ctx.org.fleet }}
        commands={ctx.db.ops ?? []}
        blocks={blocks}
        people={Object.fromEntries(ctx.db.users.map((u) => [u.id, u.name]))}
        actor={{ name: ctx.user.name, roles: ctx.user.roles.join(", "), canRespond: ctx.can("update") }}
        initial={{ t: t0, flight: one(sp.f) ?? "F-102", playing: one(sp.play) === "1", view: one(sp.view) === "3d" ? "3d" : "2d" }}
        googleKey={process.env.GOOGLE_MAPS_API_KEY?.trim() || null}
        flash={{ ok: one(sp.ok), error: one(sp.error) }}
      />
    </>
  );
}
