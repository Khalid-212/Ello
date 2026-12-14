import { prisma } from "@ello/db";
import { createCall } from "./calls";
import { parseUsE164 } from "./phone";
import type { TenantContext } from "./tenancy";
import {
  PHONE_TOKEN_TTL_SECONDS,
  gatewayTelephonyWsUrl,
  signVoiceToken,
  voiceSigningSecret,
} from "./voice-token";

export const UNASSIGNED_LINE =
  "We're sorry, this number is not in service. Goodbye.";

export type InboundCallInput = {
  provider: string;
  providerCallId: string;
  fromE164: string;
  toE164: string;
  forwardedFromE164?: string | null;
};

export type InboundCallResult =
  | {
      action: "stream";
      callId: string;
      businessId: string;
      token: string;
      streamUrl: string;
      alreadyClaimed: boolean;
    }
  | {
      action: "reject";
      reason: "unassigned" | "draft" | "suspended" | "invalid";
      message: string;
    };

function redactE164(value: string) {
  if (value.length < 8) return "***";
  return `${value.slice(0, 4)}***${value.slice(-2)}`;
}

export function alertOperator(message: string, details: Record<string, string>) {
  console.error(`[ello-operator] ${message}`, details);
}

function callTenant(businessId: string): TenantContext {
  return { businessId, role: "call", actor: "call" };
}

export async function resolveAssignedNumber(toE164: string) {
  const parsed = parseUsE164(toE164);
  if (!parsed.ok) return null;
  return prisma.phoneNumber.findUnique({
    where: { e164: parsed.e164 },
    include: { business: true },
  });
}

export async function routeInboundCall(
  input: InboundCallInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<InboundCallResult> {
  const to = parseUsE164(input.toE164);
  const from = parseUsE164(input.fromE164);
  if (!to.ok || !from.ok) {
    return { action: "reject", reason: "invalid", message: UNASSIGNED_LINE };
  }

  const forwarded = input.forwardedFromE164
    ? parseUsE164(input.forwardedFromE164)
    : null;

  let record = await prisma.phoneNumber.findUnique({
    where: { e164: to.e164 },
    include: { business: true },
  });

  if (!record && forwarded?.ok) {
    record = await prisma.phoneNumber.findFirst({
      where: { forwardedFromE164: forwarded.e164, status: "ASSIGNED" },
      include: { business: true },
    });
  }

  if (!record?.businessId || record.status !== "ASSIGNED" || !record.business) {
    alertOperator("Inbound call to unassigned number", {
      to: redactE164(to.e164),
      providerCallId: input.providerCallId.slice(0, 12),
    });
    return { action: "reject", reason: "unassigned", message: UNASSIGNED_LINE };
  }

  if (record.business.status === "SUSPENDED") {
    alertOperator("Inbound call to suspended business", {
      businessId: record.businessId,
      to: redactE164(to.e164),
    });
    return { action: "reject", reason: "suspended", message: UNASSIGNED_LINE };
  }

  if (record.business.status === "DRAFT") {
    alertOperator("PSTN call rejected for draft business", {
      businessId: record.businessId,
      to: redactE164(to.e164),
    });
    return { action: "reject", reason: "draft", message: UNASSIGNED_LINE };
  }

  const tenant = callTenant(record.businessId);
  const call = await createCall(tenant, {
    source: "PHONE",
    providerCallId: input.providerCallId,
    fromE164: from.e164,
    toE164: record.e164,
    forwardedFromE164: forwarded?.ok ? forwarded.e164 : undefined,
    summary: "Inbound phone call",
  });
  if (!call) {
    return { action: "reject", reason: "unassigned", message: UNASSIGNED_LINE };
  }

  const alreadyClaimed = Boolean(call.gatewayClaimedAt);
  if (alreadyClaimed) {
    return {
      action: "stream",
      callId: call.id,
      businessId: record.businessId,
      token: "",
      streamUrl: "",
      alreadyClaimed: true,
    };
  }

  const token = signVoiceToken(
    {
      callId: call.id,
      businessId: record.businessId,
      source: "PHONE",
      language: "en",
    },
    voiceSigningSecret(env),
    PHONE_TOKEN_TTL_SECONDS,
  );

  return {
    action: "stream",
    callId: call.id,
    businessId: record.businessId,
    token,
    streamUrl: gatewayTelephonyWsUrl(token, env),
    alreadyClaimed: false,
  };
}
