import type { AccountRole } from "./account-roles";

const ALL: AccountRole[] = ["super_admin", "admin", "member"];
const SUPER: AccountRole[] = ["super_admin"];
const LEADER: AccountRole[] = ["admin"];
const MANAGERS: AccountRole[] = ["super_admin", "admin"];

/** Which roles may open each section. A path not listed here is open to nobody. */
const SECTION_ROLES: Record<string, AccountRole[]> = {
  "/dashboard": ALL,
  "/report": ["admin", "member"],
  "/reports": ALL,
  "/changes": ALL,
  "/orders": ALL,
  "/finances": ALL,
  "/analytics": ALL,
  "/top-earners": ALL,
  "/feedback": ALL,
  "/attendance": ALL,
  "/notifications": ALL,
  "/profile": ALL,
  "/team": LEADER,
  "/evidence": MANAGERS,
  "/teams": SUPER,
  "/people": SUPER,
  "/approvals": SUPER,
  "/access": SUPER,
  "/settings": SUPER,
  "/activity": SUPER,
  "/become-leader": ["member"],
};

/** A single account page is open to Team Leaders too; the full user list is not. */
const ACCOUNT_DETAIL = /^\/people\/[^/]+/;

export function canOpen(role: AccountRole, path: string): boolean {
  const clean = path.replace(/\/+$/, "") || "/";
  if (ACCOUNT_DETAIL.test(clean)) return MANAGERS.includes(role);
  const section = `/${clean.split("/")[1] ?? ""}`;
  return SECTION_ROLES[section]?.includes(role) ?? false;
}

export const WORKSPACE_LABELS: Record<AccountRole, string> = {
  super_admin: "Organisation control",
  admin: "Team Leader workspace",
  member: "My workspace",
};
