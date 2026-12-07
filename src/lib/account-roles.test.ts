import { describe, expect, it } from "vitest";
import { canAssignRole } from "./account-roles";
describe("Super Admin role controls", () => {
  it("allows Super Admin to assign an ordinary user's role", () => expect(canAssignRole("super_admin", "member", false)).toBe(true));
  it("does not let an Admin assign roles", () => expect(canAssignRole("admin", "member", false)).toBe(false));
  it("does not let an ordinary user assign roles", () => expect(canAssignRole("member", "member", false)).toBe(false));
  it("protects Super Admin accounts", () => expect(canAssignRole("super_admin", "super_admin", false)).toBe(false));
});
