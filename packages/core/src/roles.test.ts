import { describe, expect, it } from "vitest";
import {
  canDeleteBusiness,
  canEditBusiness,
  canManageMembers,
  mapAuthRole,
  toAuthInviteRole,
} from "./roles";

describe("auth role mapping", () => {
  it("maps Better Auth member to staff", () => {
    expect(mapAuthRole("member")).toBe("staff");
  });

  it("keeps owner and admin", () => {
    expect(mapAuthRole("owner")).toBe("owner");
    expect(mapAuthRole("admin")).toBe("admin");
  });

  it("uses the first comma-separated role", () => {
    expect(mapAuthRole("owner,admin")).toBe("owner");
  });

  it("maps staff invites onto Better Auth member", () => {
    expect(toAuthInviteRole("staff")).toBe("member");
    expect(toAuthInviteRole("admin")).toBe("admin");
  });

  it("enforces the permissions table", () => {
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("staff")).toBe(false);
    expect(canEditBusiness("staff")).toBe(false);
    expect(canEditBusiness("admin")).toBe(true);
    expect(canDeleteBusiness("owner")).toBe(true);
    expect(canDeleteBusiness("admin")).toBe(false);
  });
});
