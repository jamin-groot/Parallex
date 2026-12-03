import { fleetOf } from "./fleet";
import type { Db } from "./types";
import { MISSIONS, dispatchBlock } from "./ops";

/** Dispatch check per flight for a tenant: only that tenant's airworthy aircraft fly. */
export function dispatchBlocks(db: Pick<Db, "aircraft">, tenantId: string, today = new Date().toISOString().slice(0, 10)) {
  const fleet = fleetOf(db, tenantId);
  return Object.fromEntries(MISSIONS.map((m) => [m.id, dispatchBlock(fleet.find((a) => a.assetId === m.assetId), today)])) as Record<string, string | null>;
}
