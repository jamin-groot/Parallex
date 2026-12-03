import { NextResponse } from "next/server";
import { findOrg } from "@parallax/fixtures";
import { read } from "@/lib/db";
import { importPhase } from "@/lib/domain";
import { actor, can } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Background jobs for the top-bar list: this tenant's survey imports, newest first. Read privilege required. */
export async function GET(_req: Request, { params }: { params: Promise<{ org: string }> }) {
  const org = findOrg((await params).org);
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await actor(org.id);
  if (!can(user, "read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await read();
  const now = Date.now();
  const jobs = db.imports
    .filter((r) => r.tenantId === org.id)
    .slice(0, 12)
    .map((r) => {
      const { phase, note } = importPhase(r, now);
      const project = db.projects.find((p) => p.id === r.projectId && p.tenantId === org.id);
      return { id: r.id, name: r.datasetName, file: r.fileName, phase, note, at: r.createdAt, href: project ? `/org/${org.slug}/surveys/${project.id}` : `/org/${org.slug}/surveys` };
    });
  return NextResponse.json({ jobs }, { headers: { "Cache-Control": "no-store" } });
}
