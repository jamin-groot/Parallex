import type { Privilege, Role, User } from "./types";

/** Role → privilege map (Master PRD §2). Pure so tests and the assistant can use it. */
export const ROLE_PRIVILEGES: Record<Role, Privilege[]> = {
  owner: ["read", "create", "update", "submit", "approve", "publish", "archive", "export", "administer", "audit_read", "safety_restricted"],
  admin: ["read", "administer", "audit_read", "export"],
  fleet_manager: ["read", "create", "update", "submit", "archive"],
  engineer: ["read", "create", "update", "submit"],
  survey_analyst: ["read", "create", "update", "submit", "publish"],
  records_contributor: ["read", "create", "update", "submit"],
  approver: ["read", "approve", "publish", "safety_restricted"],
  viewer: ["read"],
};

export const privilegesOf = (u: User) => new Set<Privilege>(u.roles.flatMap((r) => ROLE_PRIVILEGES[r]));
