import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findAircraft, findOrg } from "@parallax/fixtures";
import { TwinScreen } from "@/components/TwinScreen";

export default async function TwinPage({ params }: { params: Promise<{ org: string; asset: string }> }) {
  const p = await params;
  const org = findOrg(p.org);
  // Tenant-scoped lookup: an asset ID from another tenant resolves to the same safe not-found response.
  const aircraft = org ? findAircraft(org.id, p.asset) : undefined;
  if (!org || !aircraft) notFound();
  return (
    <Suspense fallback={<div className="twin" role="status">Loading twin…</div>}>
      <TwinScreen org={org} aircraft={aircraft} />
    </Suspense>
  );
}
