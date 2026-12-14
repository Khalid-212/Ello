export const TENANT_ROLES = [
  "owner",
  "admin",
  "staff",
  "call",
  "system",
] as const;

export type TenantRole = (typeof TENANT_ROLES)[number];
export type TenantActor = "user" | "call" | "system";

export type TenantContext = {
  businessId: string;
  userId?: string;
  role: TenantRole;
  actor: TenantActor;
};

export class TenantIsolationError extends Error {
  readonly code = "TENANT_ISOLATION";

  constructor(message = "Cannot access another business's records.") {
    super(message);
    this.name = "TenantIsolationError";
  }
}

export function tenantWhere(ctx: TenantContext) {
  if (!ctx.businessId) {
    throw new TenantIsolationError("Tenant context is missing a business id.");
  }
  return { businessId: ctx.businessId };
}

export function businessWhere(ctx: TenantContext) {
  if (!ctx.businessId) {
    throw new TenantIsolationError("Tenant context is missing a business id.");
  }
  return { id: ctx.businessId };
}

export function assertSameBusiness(ctx: TenantContext, businessId: string) {
  if (ctx.businessId !== businessId) {
    throw new TenantIsolationError();
  }
}

export function callActor(ctx: TenantContext) {
  return ctx.actor === "call";
}

export function staffActor(ctx: TenantContext) {
  return (
    ctx.actor === "user" &&
    (ctx.role === "owner" || ctx.role === "admin" || ctx.role === "staff")
  );
}

export function auditActorType(
  ctx: TenantContext,
): "USER" | "CALL" | "SYSTEM" {
  if (ctx.actor === "call") return "CALL";
  if (ctx.actor === "user") return "USER";
  return "SYSTEM";
}
