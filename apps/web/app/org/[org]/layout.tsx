import { notFound } from "next/navigation";
import { findOrg } from "@parallax/fixtures";
import { Rail } from "@/components/Shell";

export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  // Fixture membership check. Production resolves an active membership server-side (Master PRD §2).
  if (!findOrg(org)) notFound();
  return (
    <div className="app">
      <Rail org={org} />
      <main id="main" className="app__main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
