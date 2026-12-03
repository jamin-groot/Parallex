import { Suspense } from "react";
import { Workspace } from "@/components/Workspace";
import { fleetOf } from "@/lib/fleet";
import { one } from "@/lib/flash";
import { pageCtx } from "@/lib/page";

export default async function WorkspacePage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  // Only this tenant's rows reach the client component.
  const data = {
    fleet: fleetOf(ctx.db, ctx.org.id).filter((a) => a.status !== "retired"),
    comparisons: (ctx.db.comparisons ?? []).map((c) => ({ ...c, byName: ctx.nameOf(c.by) })),
    canSave: ctx.can("create"),
    flash: { ok: one(sp.ok), error: one(sp.error) },
  };
  return (
    <Suspense fallback={<div className="ws ws--loading" role="status">Loading workspace…</div>}>
      <h1 className="px-sr-only">{ctx.org.name} workspace</h1>
      <Workspace org={ctx.org} data={data} />
    </Suspense>
  );
}
