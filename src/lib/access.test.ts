import { describe, expect, it } from "vitest";
import { canOpen } from "./access";
import { navFor } from "@/components/app/nav";
import type { AccountRole } from "./account-roles";

const ROLES: AccountRole[] = ["super_admin", "admin", "member"];
const paths = (role: AccountRole) => navFor(role).flatMap((g) => g.items.map((i) => i.to));

describe("Role access levels", () => {
  it.each(["/teams", "/people", "/approvals", "/access", "/settings", "/activity"])("keeps %s for the Super Admin only", (p) => {
    expect(ROLES.filter((r) => canOpen(r, p))).toEqual(["super_admin"]);
  });
  it("keeps My Team for Admins (Team Leaders) only", () => expect(ROLES.filter((r) => canOpen(r, "/team"))).toEqual(["admin"]));
  it("keeps scouting evidence review away from Ordinary Users", () => expect(ROLES.filter((r) => canOpen(r, "/evidence"))).toEqual(["super_admin", "admin"]));
  it("lets an Admin open one account but not the full user list", () => {
    expect(canOpen("admin", "/people/abc")).toBe(true);
    expect(canOpen("admin", "/people")).toBe(false);
  });
  it("blocks an Ordinary User from any account page", () => expect(canOpen("member", "/people/abc")).toBe(false));
  it("offers the Team Leader application to Ordinary Users only", () => expect(ROLES.filter((r) => canOpen(r, "/become-leader"))).toEqual(["member"]));
  it("does not ask the Super Admin for a daily report", () => expect(ROLES.filter((r) => canOpen(r, "/report"))).toEqual(["admin", "member"]));
  it("blocks unknown sections", () => expect(canOpen("super_admin", "/secret")).toBe(false));
});

describe("Role menus", () => {
  it.each(ROLES)("only lists pages the %s may open", (role) => {
    expect(paths(role).filter((p) => !canOpen(role, p))).toEqual([]);
  });
  it("gives each role a different menu", () => {
    const menus = ROLES.map((r) => JSON.stringify(navFor(r)));
    expect(new Set(menus).size).toBe(3);
  });
});
