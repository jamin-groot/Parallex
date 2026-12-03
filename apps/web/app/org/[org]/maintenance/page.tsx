import { RecordList } from "@/components/mod/Records";
import { pageCtx } from "@/lib/page";
import type { SearchParams } from "@/lib/flash";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  return <RecordList ctx={await pageCtx(params)} section="maintenance" sp={await searchParams} />;
}
