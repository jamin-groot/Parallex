import "server-only";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { findOrg } from "@parallax/fixtures";
import { read } from "./db";
import { actor, can } from "./session";
import type { Db, Privilege } from "./types";

/** Server-side page context: tenant from the route, acting member of that tenant, tenant-scoped data. */
export async function pageCtx(params: Promise<{ org: string }>) {
  const org = findOrg((await params).org);
  if (!org) notFound();
  const db = await read();
  const user = await actor(org.id);
  const t = org.id;
  const scoped: Db = {
    ...db,
    users: db.users.filter((x) => x.tenantId === t), docs: db.docs.filter((x) => x.tenantId === t), comments: db.comments.filter((x) => x.tenantId === t),
    records: db.records.filter((x) => x.tenantId === t), projects: db.projects.filter((x) => x.tenantId === t), datasets: db.datasets.filter((x) => x.tenantId === t),
    imports: db.imports.filter((x) => x.tenantId === t), measurements: db.measurements.filter((x) => x.tenantId === t), reports: db.reports.filter((x) => x.tenantId === t),
    apiKeys: db.apiKeys.filter((x) => x.tenantId === t), answers: (db.answers ?? []).filter((x) => x.tenantId === t && x.userId === user.id), audit: db.audit.filter((x) => x.tenantId === t), ops: (db.ops ?? []).filter((x) => x.tenantId === t),
    aircraft: (db.aircraft ?? []).filter((x) => x.tenantId === t), comparisons: (db.comparisons ?? []).filter((x) => x.tenantId === t),
  };
  const nameOf = (id: string) => scoped.users.find((u) => u.id === id)?.name ?? "Former member";
  return { org, now: Date.now(), db: scoped, user, can: (p: Privilege) => can(user, p), nameOf, idem: () => randomUUID() };
}
export type PageCtx = Awaited<ReturnType<typeof pageCtx>>;

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtTime = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
