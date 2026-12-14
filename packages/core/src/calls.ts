import { prisma } from "@ello/db";
import type { Prisma } from "@ello/db";
import { tenantWhere, type TenantContext } from "./tenancy";
import { currentAgentConfig, getBusinessForTenant } from "./business";
import { pickCallOutcome } from "./outcomes";
import { LIVE_MODEL } from "./receptionist-prompt";

const PRESERVE_OUTCOMES = new Set(["BOOKED", "MESSAGE_TAKEN"]);

export type CallOutcomeName =
  | "IN_PROGRESS"
  | "INFO"
  | "BOOKED"
  | "MESSAGE_TAKEN"
  | "ABANDONED"
  | "FAILED";

export async function createCall(
  ctx: TenantContext,
  input: {
    source?: "PHONE" | "WEB_TEST" | "STAFF" | "OUTBOUND";
    summary?: string;
    fromE164?: string;
    toE164?: string;
    forwardedFromE164?: string;
    providerCallId?: string;
    aiProvider?: string;
    aiModel?: string;
  } = {},
) {
  const business = await getBusinessForTenant(ctx);
  if (!business) return null;
  const agent = currentAgentConfig(business);

  if (input.providerCallId) {
    const existing = await prisma.call.findUnique({
      where: { providerCallId: input.providerCallId },
    });
    if (existing) {
      if (existing.businessId !== ctx.businessId) return null;
      return existing;
    }
  }

  try {
    return await prisma.call.create({
      data: {
        businessId: ctx.businessId,
        source: input.source ?? "WEB_TEST",
        outcome: "IN_PROGRESS",
        summary: input.summary ?? null,
        fromE164: input.fromE164 ?? null,
        toE164: input.toE164 ?? null,
        forwardedFromE164: input.forwardedFromE164 ?? null,
        providerCallId: input.providerCallId ?? null,
        agentConfigId: agent?.id ?? null,
        agentConfigVersion: agent?.version ?? null,
        aiProvider: input.aiProvider ?? agent?.aiProvider ?? "gemini",
        aiModel: input.aiModel ?? agent?.aiModel ?? LIVE_MODEL,
      },
    });
  } catch (error) {
    if (
      input.providerCallId &&
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const existing = await prisma.call.findUnique({
        where: { providerCallId: input.providerCallId },
      });
      if (existing && existing.businessId === ctx.businessId) return existing;
    }
    throw error;
  }
}

export async function claimCallForGateway(ctx: TenantContext, callId: string) {
  const claimed = await prisma.call.updateMany({
    where: {
      ...tenantWhere(ctx),
      id: callId,
      gatewayClaimedAt: null,
    },
    data: { gatewayClaimedAt: new Date() },
  });
  return claimed.count === 1;
}

export async function getCall(ctx: TenantContext, callId: string) {
  return prisma.call.findFirst({
    where: { ...tenantWhere(ctx), id: callId },
  });
}

export async function endCall(
  ctx: TenantContext,
  input: {
    callId: string;
    outcome?: CallOutcomeName;
    summary?: string;
  },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing) return null;

  const next = pickCallOutcome(
    existing.outcome,
    input.outcome ?? (existing.outcome as CallOutcomeName),
  );
  const preserveSummary = PRESERVE_OUTCOMES.has(existing.outcome);
  return prisma.call.update({
    where: { id: existing.id },
    data: {
      endedAt: new Date(),
      outcome: next,
      summary: preserveSummary
        ? existing.summary
        : (input.summary ?? existing.summary),
    },
  });
}

export async function applyCallOutcome(
  ctx: TenantContext,
  input: {
    callId: string;
    outcome: CallOutcomeName;
    summary?: string;
    customerId?: string;
  },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing) return null;
  const next = pickCallOutcome(existing.outcome, input.outcome);
  return prisma.call.update({
    where: { id: existing.id },
    data: {
      outcome: next,
      ...(input.summary && !PRESERVE_OUTCOMES.has(existing.outcome)
        ? { summary: input.summary }
        : input.summary && next === input.outcome
          ? { summary: input.summary }
          : {}),
      ...(input.customerId ? { customerId: input.customerId } : {}),
    },
  });
}

export async function setCallProviderId(
  ctx: TenantContext,
  input: { callId: string; providerCallId: string },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing) return null;
  return prisma.call.update({
    where: { id: existing.id },
    data: { providerCallId: input.providerCallId },
  });
}

export async function setCallSummary(
  ctx: TenantContext,
  input: { callId: string; summary: string },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing || PRESERVE_OUTCOMES.has(existing.outcome)) return existing;
  return prisma.call.update({
    where: { id: existing.id },
    data: { summary: input.summary },
  });
}

export async function setCallProgress(
  ctx: TenantContext,
  input: { callId: string; summary: string; booked?: boolean },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing) return null;
  if (PRESERVE_OUTCOMES.has(existing.outcome)) return existing;
  return prisma.call.update({
    where: { id: existing.id },
    data: {
      outcome: input.booked ? "BOOKED" : "IN_PROGRESS",
      summary: input.summary,
    },
  });
}

export async function markCallBooked(
  ctx: TenantContext,
  input: { callId: string; customerId: string; summary: string },
) {
  const existing = await getCall(ctx, input.callId);
  if (!existing) return null;
  return prisma.call.update({
    where: { id: existing.id },
    data: {
      outcome: "BOOKED",
      customerId: input.customerId,
      summary: input.summary,
    },
  });
}

export async function appendCallEvent(
  ctx: TenantContext,
  input: {
    callId: string;
    type: "TRANSCRIPT" | "TOOL_CALL" | "TOOL_RESULT" | "STATE" | "ERROR";
    role?: string;
    payload: Prisma.InputJsonValue;
  },
) {
  const call = await getCall(ctx, input.callId);
  if (!call) return null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const last = await tx.callEvent.findFirst({
          where: { callId: call.id },
          orderBy: { sequence: "desc" },
          select: { sequence: true },
        });
        return tx.callEvent.create({
          data: {
            businessId: ctx.businessId,
            callId: call.id,
            sequence: (last?.sequence ?? 0) + 1,
            type: input.type,
            role: input.role ?? null,
            payload: input.payload,
          },
        });
      });
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? error.code
          : null;
      if (code !== "P2002" || attempt === 3) throw error;
    }
  }
  return null;
}

export async function recordCallUsage(
  ctx: TenantContext,
  input: {
    callId: string;
    kind:
      | "TELEPHONY_SECONDS"
      | "AI_INPUT_AUDIO_SECONDS"
      | "AI_OUTPUT_AUDIO_SECONDS"
      | "AI_INPUT_TOKENS"
      | "AI_OUTPUT_TOKENS"
      | "VOICE_AGENT_SECONDS";
    quantity: number;
  },
) {
  if (input.quantity <= 0) return null;
  const call = await getCall(ctx, input.callId);
  if (!call) return null;
  return prisma.usageRecord.create({
    data: {
      businessId: ctx.businessId,
      callId: call.id,
      kind: input.kind,
      quantity: Math.round(input.quantity),
    },
  });
}
