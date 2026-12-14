import { prisma } from "@ello/db";
import { parseUsE164 } from "./phone";
import { tenantWhere, type TenantContext } from "./tenancy";

export async function upsertCustomerByPhone(
  ctx: TenantContext,
  input: { fullName?: string; phone: string; email?: string },
) {
  const parsed = parseUsE164(input.phone);
  if (!parsed.ok) return { ok: false as const, error: parsed.error };
  const name = input.fullName?.trim() || "Caller";

  const customer = await prisma.customer.upsert({
    where: {
      businessId_phoneE164: {
        businessId: ctx.businessId,
        phoneE164: parsed.e164,
      },
    },
    update: {
      fullName: name,
      ...(input.email ? { email: input.email } : {}),
    },
    create: {
      businessId: ctx.businessId,
      fullName: name,
      phoneE164: parsed.e164,
      email: input.email ?? null,
    },
  });

  return { ok: true as const, customer };
}

export async function createFollowUp(
  ctx: TenantContext,
  input: {
    reason: string;
    callId?: string;
    customerId?: string;
  },
) {
  const reason = input.reason.trim();
  if (!reason) return null;

  return prisma.followUp.create({
    data: {
      businessId: ctx.businessId,
      reason,
      callId: input.callId ?? null,
      customerId: input.customerId ?? null,
      status: "OPEN",
    },
  });
}

export async function enqueueStaffNotification(
  ctx: TenantContext,
  followUpId: string,
) {
  const followUp = await prisma.followUp.findFirst({
    where: { ...tenantWhere(ctx), id: followUpId },
  });
  if (!followUp) return null;

  await prisma.auditLog.create({
    data: {
      businessId: ctx.businessId,
      actorType: "SYSTEM",
      action: "follow_up.notify_queued",
      targetType: "FollowUp",
      targetId: followUp.id,
      after: { reason: followUp.reason, callId: followUp.callId },
    },
  });

  return followUp;
}
