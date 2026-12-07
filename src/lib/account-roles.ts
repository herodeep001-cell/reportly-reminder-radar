export type AccountRole = "super_admin" | "admin" | "member";
export const ROLE_LABELS: Record<AccountRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin (Team Leader)",
  member: "Ordinary User",
};
export function canAssignRole(actor: AccountRole, target: AccountRole, sameAccount: boolean) {
  return actor === "super_admin" && target !== "super_admin" && !sameAccount;
}
