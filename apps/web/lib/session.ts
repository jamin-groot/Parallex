import "server-only";
import { cookies } from "next/headers";
import { read } from "./db";
import { ROLE_PRIVILEGES } from "./roles";
import type { Privilege, User } from "./types";

/**
 * Development session: the acting user is chosen in Admin → "Act as" and kept in a cookie.
 * Production replaces this with the OIDC broker and membership resolution (Master PRD §2, §5 Identity).
 */
export { ROLE_PRIVILEGES } from "./roles";

export const privilegesOf = (u: User) => new Set(u.roles.flatMap((r) => ROLE_PRIVILEGES[r]));
export const can = (u: User, p: Privilege) => privilegesOf(u).has(p);

const DEFAULT: Record<string, string> = { org_nw: "u_ana", org_hl: "u_hal" };

export async function actor(tenantId: string): Promise<User> {
  const db = await read();
  const id = (await cookies()).get("px_user")?.value;
  const u = db.users.find((x) => x.id === id && x.tenantId === tenantId && x.active) ?? db.users.find((x) => x.id === DEFAULT[tenantId]);
  if (!u) throw new Error("No active membership for tenant");
  return u;
}
