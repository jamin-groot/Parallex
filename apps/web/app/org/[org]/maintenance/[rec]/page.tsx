import { RecordDetail } from "@/components/mod/Records";
import { pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string; rec: string }>; searchParams: SearchParams }) {
  const { rec } = await params;
  return <RecordDetail ctx={await pageCtx(params)} section="maintenance" id={rec} sp={await searchParams} />;
}
