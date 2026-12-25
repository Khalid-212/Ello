import { prisma } from "@ello/db";
import {
  createTelephonyProviderFromEnv,
  FakeTelephonyProvider,
  type AvailableNumber,
  type TelephonyProvider,
} from "@ello/telephony";
import { canEditBusiness } from "./roles";
import { parseUsE164 } from "./phone";
import { auditActorType, tenantWhere, type TenantContext } from "./tenancy";

const AREA_CODE = /^[2-9]\d{2}$/;

export type AssignedNumber = {
  id: string;
  e164: string;
  provider: string;
  forwardedFromE164: string | null;
};

function assertEditor(ctx: TenantContext) {
  if (!canEditBusiness(ctx.role)) {
    throw new Error("Only an owner or admin can manage numbers.");
  }
}

async function writeAudit(
  ctx: TenantContext,
  action: string,
  targetId: string,
  after: unknown,
) {
  await prisma.auditLog.create({
    data: {
      businessId: ctx.businessId,
      actorType: auditActorType(ctx),
      actorId: ctx.userId ?? null,
      action,
      targetType: "PhoneNumber",
      targetId,
      after: after as object,
    },
  });
}

export function numberPurchaseProvider(
  env: NodeJS.ProcessEnv = process.env,
): TelephonyProvider {
  if (env.NUMBER_PURCHASE_LIVE === "1") {
    return createTelephonyProviderFromEnv(env);
  }
  return new FakeTelephonyProvider();
}

export function parseAreaCode(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!AREA_CODE.test(digits)) {
    throw new Error("Enter a 3-digit US area code.");
  }
  return digits;
}

export async function getAssignedNumber(ctx: TenantContext) {
  return prisma.phoneNumber.findFirst({
    where: { ...tenantWhere(ctx), status: "ASSIGNED" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      e164: true,
      provider: true,
      forwardedFromE164: true,
    },
  });
}

export async function searchAvailableNumbers(
  ctx: TenantContext,
  areaCode: string,
  provider: TelephonyProvider = numberPurchaseProvider(),
): Promise<AvailableNumber[]> {
  assertEditor(ctx);
  const code = parseAreaCode(areaCode);
  const found = await provider.searchNumbers(code);
  if (found.length === 0) return [];
  const taken = await prisma.phoneNumber.findMany({
    where: { e164: { in: found.map((row) => row.e164) } },
    select: { e164: true },
  });
  const used = new Set(taken.map((row) => row.e164));
  return found.filter((row) => !used.has(row.e164));
}

export async function assignAvailableNumber(
  ctx: TenantContext,
  input: { areaCode: string; providerNumberId: string },
  provider: TelephonyProvider = numberPurchaseProvider(),
) {
  assertEditor(ctx);
  const existing = await getAssignedNumber(ctx);
  if (existing) {
    throw new Error("Release the current number before assigning another.");
  }

  const offered = await searchAvailableNumbers(ctx, input.areaCode, provider);
  const match = offered.find(
    (row) => row.providerNumberId === input.providerNumberId.trim(),
  );
  if (!match) {
    throw new Error("That number is no longer available. Search again.");
  }

  const purchased = await provider.buyNumber(match.providerNumberId);
  const parsed = parseUsE164(purchased.e164);
  if (!parsed.ok) {
    throw new Error("The provider returned an invalid number.");
  }

  try {
    const created = await prisma.phoneNumber.create({
      data: {
        e164: parsed.e164,
        provider: provider.name,
        providerNumberId: purchased.providerNumberId,
        status: "ASSIGNED",
        businessId: ctx.businessId,
      },
    });
    await writeAudit(ctx, "business.number.assign", created.id, {
      e164: created.e164,
      provider: created.provider,
    });
    return created;
  } catch (error) {
    await provider.releaseNumber(purchased.providerNumberId).catch(() => undefined);
    throw error;
  }
}

export async function saveNumberForwarding(
  ctx: TenantContext,
  shopPhone: string,
) {
  assertEditor(ctx);
  const assigned = await prisma.phoneNumber.findFirst({
    where: { ...tenantWhere(ctx), status: "ASSIGNED" },
  });
  if (!assigned) {
    throw new Error("Assign a number before saving forwarding.");
  }
  const parsed = parseUsE164(shopPhone);
  if (!parsed.ok) throw new Error(parsed.error);
  if (parsed.e164 === assigned.e164) {
    throw new Error("Enter the shop number callers already use.");
  }

  const updated = await prisma.phoneNumber.update({
    where: { id: assigned.id },
    data: { forwardedFromE164: parsed.e164 },
  });
  await writeAudit(ctx, "business.number.forward", updated.id, {
    e164: updated.e164,
    forwardedFromE164: updated.forwardedFromE164,
  });
  return updated;
}

export async function releaseAssignedNumber(
  ctx: TenantContext,
  confirmed: boolean,
  provider: TelephonyProvider = numberPurchaseProvider(),
) {
  assertEditor(ctx);
  if (!confirmed) {
    throw new Error("Confirm release before removing the number.");
  }
  const assigned = await prisma.phoneNumber.findFirst({
    where: { ...tenantWhere(ctx), status: "ASSIGNED" },
  });
  if (!assigned) {
    throw new Error("No number is assigned to this business.");
  }

  if (assigned.providerNumberId) {
    await provider.releaseNumber(assigned.providerNumberId);
  }

  const released = await prisma.phoneNumber.update({
    where: { id: assigned.id },
    data: {
      status: "AVAILABLE",
      businessId: null,
      forwardedFromE164: null,
    },
  });
  await writeAudit(ctx, "business.number.release", released.id, {
    e164: released.e164,
  });
  return released;
}

