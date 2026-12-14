import type { TenantRole } from "./tenancy";

export const STAFF_ROLES = ["owner", "admin", "staff"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type InviteRole = "admin" | "staff";

export function mapAuthRole(role: string | null | undefined): TenantRole {
  const primary = (role ?? "member").split(",")[0]?.trim() || "member";
  if (primary === "member") return "staff";
  if (primary === "owner" || primary === "admin" || primary === "staff") {
    return primary;
  }
  return "staff";
}

export function toAuthInviteRole(role: InviteRole): "admin" | "member" {
  return role === "staff" ? "member" : "admin";
}

export function isInviteRole(value: string): value is InviteRole {
  return value === "admin" || value === "staff";
}

export function canManageMembers(role: TenantRole) {
  return role === "owner" || role === "admin";
}

export function canEditBusiness(role: TenantRole) {
  return role === "owner" || role === "admin";
}

export function canDeleteBusiness(role: TenantRole) {
  return role === "owner";
}

export function isStaffRole(role: TenantRole): role is StaffRole {
  return role === "owner" || role === "admin" || role === "staff";
}

export function ownerCountFromRoles(roles: string[]) {
  return roles.filter((role) =>
    role.split(",").some((part) => part.trim() === "owner"),
  ).length;
}
