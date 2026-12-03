import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findOrg } from "@parallax/fixtures";
import { Workspace } from "@/components/Workspace";

export default async function WorkspacePage({ params }: { params: Promise<{ org: string }> }) {
  const org = findOrg((await params).org);
  if (!org) notFound();
  return (
    <Suspense fallback={<div className="ws ws--loading" role="status">Loading workspace…</div>}>
      <h1 className="px-sr-only">{org.name} workspace</h1>
      <Workspace org={org} />
    </Suspense>
  );
}
