import { prisma } from "@ello/db";
import { canEditBusiness } from "./roles";
import { createCall } from "./calls";
import {
  addDncEntry,
  canPlaceOutboundCall,
  clampCallingWindow,
} from "./contacts";
import { getBusinessForTenant } from "./business";
import { parseUsE164 } from "./phone";
import { tenantWhere, type TenantContext } from "./tenancy";

const RETRYABLE = new Set(["PENDING", "QUEUED", "FAILED"]);

export type CampaignSegment = {
  tag?: string | null;
  consentOnly?: boolean;
};

export type OutboundDialRequest = {
  toE164: string;
  fromE164: string | null;
  variables: {
    customer_name: string;
    offer: string;
    campaign_script: string;
  };
  metadata: {
    campaignId: string;
    campaignContactId: string;
  };
  agentId?: string | null;
};

export type OutboundDialResult =
  | {
      placed: true;
      providerCallId: string;
      voicemail?: boolean;
      /** Set when the dialer already knows the finished outcome (tests, voicemail). */
      finalOutcome?: string;
    }
  | { placed: false; reason: string; liveBlocked?: boolean };

export type OutboundDialer = {
  place(request: OutboundDialRequest): Promise<OutboundDialResult>;
};

export type CreateCampaignInput = {
  name: string;
  offerText: string;
  script?: string | null;
  fromNumberId?: string | null;
  windowStartHour?: number;
  windowEndHour?: number;
  maxAttempts?: number;
  concurrency?: number;
  segment?: CampaignSegment;
};

function clampInt(value: number, min: number, max: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function tagsOf(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((tag): tag is string => typeof tag === "string");
}

function isHoursBlock(reason: string) {
  return /calling hours/i.test(reason);
}

function csvCell(value: string) {
  let cell = value.replaceAll("\r", " ").replaceAll("\n", " ");
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",]/.test(cell)) return `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

async function ownedCampaign(ctx: TenantContext, campaignId: string) {
  return prisma.campaign.findFirst({
    where: { id: campaignId, ...tenantWhere(ctx) },
    include: {
      contacts: {
        include: { contact: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export async function listCampaignPhoneNumbers(ctx: TenantContext) {
  return prisma.phoneNumber.findMany({
    where: { ...tenantWhere(ctx), status: "ASSIGNED" },
    orderBy: { e164: "asc" },
  });
}

export async function contactsForSegment(
  ctx: TenantContext,
  segment: CampaignSegment = {},
) {
  const contacts = await prisma.contact.findMany({
    where: tenantWhere(ctx),
    include: {
      consents: {
        where: { revokedAt: null, channel: "OUTBOUND_VOICE" },
        take: 1,
      },
    },
    orderBy: { createdAt: "asc" },
  });
  const tag = segment.tag?.trim().toLowerCase();
  return contacts.filter((contact) => {
    if (segment.consentOnly && contact.consents.length === 0) return false;
    if (!tag) return true;
    return tagsOf(contact.tags).some((item) => item.toLowerCase() === tag);
  });
}

export async function createCampaign(
  ctx: TenantContext,
  input: CreateCampaignInput,
) {
  if (!canEditBusiness(ctx.role)) {
    return {
      ok: false as const,
      error: "Only an owner or admin can create a campaign.",
    };
  }
  const name = input.name.trim();
  const offerText = input.offerText.trim();
  if (!name) return { ok: false as const, error: "Name the campaign." };
  if (!offerText) return { ok: false as const, error: "Write the offer." };
  if (name.length > 120) {
    return { ok: false as const, error: "Campaign name is too long." };
  }
  if (offerText.length > 2000) {
    return { ok: false as const, error: "Offer text is too long." };
  }
  const script = input.script?.trim() || null;
  if (script && script.length > 4000) {
    return { ok: false as const, error: "Script is too long." };
  }

  const window = clampCallingWindow(
    input.windowStartHour ?? 8,
    input.windowEndHour ?? 21,
  );
  let fromNumberId: string | null = null;
  if (input.fromNumberId) {
    const number = await prisma.phoneNumber.findFirst({
      where: {
        id: input.fromNumberId,
        ...tenantWhere(ctx),
        status: "ASSIGNED",
      },
    });
    if (!number) {
      return { ok: false as const, error: "That from-number is not on this line." };
    }
    fromNumberId = number.id;
  }

  const matches = await contactsForSegment(ctx, {
    tag: input.segment?.tag,
    consentOnly: input.segment?.consentOnly ?? true,
  });
  if (matches.length === 0) {
    return { ok: false as const, error: "No contacts match this segment." };
  }
  if (matches.length > 500) {
    return {
      ok: false as const,
      error: "This segment has more than 500 contacts. Narrow it with a tag.",
    };
  }

  const campaign = await prisma.campaign.create({
    data: {
      businessId: ctx.businessId,
      name,
      offerText,
      script,
      fromNumberId,
      windowStartHour: window.startHour,
      windowEndHour: window.endHour,
      maxAttempts: clampInt(input.maxAttempts ?? 1, 1, 3, 1),
      concurrency: clampInt(input.concurrency ?? 1, 1, 5, 1),
      contacts: {
        create: matches.map((contact) => ({ contactId: contact.id })),
      },
    },
  });

  return {
    ok: true as const,
    campaignId: campaign.id,
    attached: matches.length,
    window,
  };
}

export async function listCampaigns(ctx: TenantContext) {
  const campaigns = await prisma.campaign.findMany({
    where: tenantWhere(ctx),
    include: { contacts: { select: { status: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return campaigns.map((campaign) => ({
    id: campaign.id,
    name: campaign.name,
    status: campaign.status,
    offerText: campaign.offerText,
    createdAt: campaign.createdAt,
    counts: countStatuses(campaign.contacts),
  }));
}

function countStatuses(contacts: { status: string }[]) {
  const counts = {
    total: contacts.length,
    pending: 0,
    calling: 0,
    completed: 0,
    skipped: 0,
    failed: 0,
    optedOut: 0,
  };
  for (const contact of contacts) {
    if (contact.status === "PENDING" || contact.status === "QUEUED") counts.pending += 1;
    else if (contact.status === "CALLING") counts.calling += 1;
    else if (contact.status === "COMPLETED") counts.completed += 1;
    else if (contact.status === "SKIPPED") counts.skipped += 1;
    else if (contact.status === "FAILED") counts.failed += 1;
    else if (contact.status === "OPTED_OUT") counts.optedOut += 1;
  }
  return counts;
}

export async function getCampaign(ctx: TenantContext, campaignId: string) {
  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, ...tenantWhere(ctx) },
    include: {
      contacts: {
        include: {
          contact: true,
          attempts: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!campaign) return null;
  const fromNumber = campaign.fromNumberId
    ? await prisma.phoneNumber.findFirst({
        where: { id: campaign.fromNumberId, ...tenantWhere(ctx) },
      })
    : null;
  return { ...campaign, fromNumber, counts: countStatuses(campaign.contacts) };
}

export async function prepareCampaign(
  ctx: TenantContext,
  campaignId: string,
  now = new Date(),
) {
  if (!canEditBusiness(ctx.role)) {
    return {
      ok: false as const,
      error: "Only an owner or admin can review a campaign.",
    };
  }
  const campaign = await ownedCampaign(ctx, campaignId);
  if (!campaign) return { ok: false as const, error: "Campaign not found." };
  if (campaign.status === "CANCELLED" || campaign.status === "DONE") {
    return { ok: false as const, error: "This campaign is closed." };
  }
  const business = await getBusinessForTenant(ctx);
  const timeZone = business?.timezone ?? "America/Chicago";
  const window = {
    startHour: campaign.windowStartHour,
    endHour: campaign.windowEndHour,
  };

  let eligible = 0;
  let skipped = 0;
  let waitingForHours = 0;

  for (const row of campaign.contacts) {
    if (!RETRYABLE.has(row.status)) continue;
    if (row.status === "FAILED" && row.attemptCount >= campaign.maxAttempts) continue;
    const gate = await canPlaceOutboundCall(
      ctx,
      row.contactId,
      now,
      timeZone,
      window,
    );
    if (gate.ok) {
      eligible += 1;
      continue;
    }
    if (isHoursBlock(gate.reason)) {
      waitingForHours += 1;
      continue;
    }
    await prisma.campaignContact.update({
      where: { id: row.id },
      data: {
        status: "SKIPPED",
        lastOutcome: gate.reason,
        lastAttemptAt: now,
      },
    });
    await prisma.campaignAttempt.create({
      data: {
        businessId: ctx.businessId,
        campaignContactId: row.id,
        outcome: "SKIPPED",
        detail: gate.reason,
      },
    });
    skipped += 1;
  }

  const status =
    campaign.status === "RUNNING" ? "RUNNING" : ("READY" as const);
  await prisma.campaign.update({
    where: { id: campaign.id },
    data: { status },
  });

  return { ok: true as const, eligible, skipped, waitingForHours, status };
}

async function refreshCampaignStatus(
  ctx: TenantContext,
  campaignId: string,
  maxAttempts: number,
) {
  const contacts = await prisma.campaignContact.findMany({
    where: { campaignId, campaign: tenantWhere(ctx) },
    select: { status: true, attemptCount: true },
  });
  const open = contacts.some((row) => {
    if (row.status === "PENDING" || row.status === "QUEUED" || row.status === "CALLING") {
      return true;
    }
    return row.status === "FAILED" && row.attemptCount < maxAttempts;
  });
  const status: "RUNNING" | "DONE" = open ? "RUNNING" : "DONE";
  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status },
  });
  return status;
}

export async function startCampaign(
  ctx: TenantContext,
  campaignId: string,
  options: { dialer?: OutboundDialer | null; now?: Date } = {},
) {
  if (!canEditBusiness(ctx.role)) {
    return {
      ok: false as const,
      error: "Only an owner or admin can start a campaign.",
    };
  }
  const now = options.now ?? new Date();
  const prepared = await prepareCampaign(ctx, campaignId, now);
  if (!prepared.ok) return prepared;

  const dialer = options.dialer;
  if (!dialer) {
    return {
      ...prepared,
      ok: false as const,
      code: "LIVE_DIALS_DISABLED" as const,
      error:
        "Live outbound dials are off until a TCPA review and your explicit approval. No numbers were called.",
    };
  }

  const campaign = await ownedCampaign(ctx, campaignId);
  if (!campaign) return { ok: false as const, error: "Campaign not found." };
  const business = await getBusinessForTenant(ctx);
  const timeZone = business?.timezone ?? "America/Chicago";
  const window = {
    startHour: campaign.windowStartHour,
    endHour: campaign.windowEndHour,
  };
  const fromNumber = campaign.fromNumberId
    ? await prisma.phoneNumber.findFirst({
        where: { id: campaign.fromNumberId, ...tenantWhere(ctx) },
      })
    : null;

  let dialed = 0;
  let used = 0;
  let voicemails = 0;
  const placedTo: string[] = [];

  for (const row of campaign.contacts) {
    if (used >= campaign.concurrency) break;
    if (!RETRYABLE.has(row.status)) continue;
    if (row.attemptCount >= campaign.maxAttempts) continue;
    const gate = await canPlaceOutboundCall(
      ctx,
      row.contactId,
      now,
      timeZone,
      window,
    );
    if (!gate.ok) continue;

    const result = await dialer.place({
      toE164: row.contact.phoneE164,
      fromE164: fromNumber?.e164 ?? null,
      variables: {
        customer_name: row.contact.fullName?.trim() || "",
        offer: campaign.offerText,
        campaign_script: campaign.script ?? "",
      },
      metadata: {
        campaignId: campaign.id,
        campaignContactId: row.id,
      },
      agentId: business?.retellAgentId ?? null,
    });

    if (!result.placed) {
      if (result.liveBlocked) {
        return {
          ...prepared,
          ok: false as const,
          code: "LIVE_DIALS_DISABLED" as const,
          error: result.reason,
          dialed,
        };
      }
      const attempts = row.attemptCount + 1;
      const retry = attempts < campaign.maxAttempts;
      await prisma.campaignContact.update({
        where: { id: row.id },
        data: {
          status: retry ? "PENDING" : "FAILED",
          attemptCount: attempts,
          lastOutcome: result.reason,
          lastAttemptAt: now,
        },
      });
      await prisma.campaignAttempt.create({
        data: {
          businessId: ctx.businessId,
          campaignContactId: row.id,
          outcome: "FAILED",
          detail: result.reason,
        },
      });
      used += 1;
      continue;
    }

    const attempts = row.attemptCount + 1;
    const voicemail = Boolean(result.voicemail);
    const finished = voicemail || Boolean(result.finalOutcome);
    const retry = voicemail && attempts < campaign.maxAttempts;
    const outcome = voicemail
      ? "VOICEMAIL"
      : (result.finalOutcome ?? "DIALING");
    const call = await createCall(ctx, {
      source: "OUTBOUND",
      fromE164: fromNumber?.e164,
      toE164: row.contact.phoneE164,
      providerCallId: result.providerCallId,
      summary: campaign.offerText,
      aiProvider: "retell",
    });
    await prisma.campaignAttempt.create({
      data: {
        businessId: ctx.businessId,
        campaignContactId: row.id,
        outcome,
        detail: call ? `call ${call.id}` : null,
        providerCallId: result.providerCallId,
        voicemail,
      },
    });
    await prisma.campaignContact.update({
      where: { id: row.id },
      data: {
        status: retry ? "PENDING" : finished ? (outcome === "FAILED" ? "FAILED" : "COMPLETED") : "CALLING",
        attemptCount: attempts,
        lastOutcome: outcome,
        lastAttemptAt: now,
      },
    });
    dialed += 1;
    used += 1;
    if (voicemail) voicemails += 1;
    placedTo.push(row.contact.phoneE164);
  }

  let status: "RUNNING" | "DONE" | "READY" = await refreshCampaignStatus(
    ctx,
    campaign.id,
    campaign.maxAttempts,
  );
  if (dialed === 0 && status === "RUNNING") {
    const calling = await prisma.campaignContact.count({
      where: { campaignId: campaign.id, status: "CALLING" },
    });
    if (calling === 0) {
      status = "READY";
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { status },
      });
    }
  }

  return {
    ...prepared,
    ok: true as const,
    dialed,
    voicemails,
    placedTo,
    status,
  };
}

export async function applyCampaignCallResult(
  ctx: TenantContext,
  input: {
    providerCallId: string;
    outcome: string;
    voicemail?: boolean;
    detail?: string;
  },
) {
  const attempt = await prisma.campaignAttempt.findFirst({
    where: { providerCallId: input.providerCallId, ...tenantWhere(ctx) },
    include: { campaignContact: { include: { campaign: true } } },
  });
  if (!attempt) return null;
  if (attempt.campaignContact.status === "OPTED_OUT") return attempt;

  const voicemail = Boolean(input.voicemail);
  const attempts = attempt.campaignContact.attemptCount;
  const max = attempt.campaignContact.campaign.maxAttempts;
  const failed = input.outcome === "FAILED";
  const retry = (voicemail || failed) && attempts < max;
  const status = retry
    ? "PENDING"
    : failed
      ? "FAILED"
      : "COMPLETED";

  await prisma.campaignAttempt.update({
    where: { id: attempt.id },
    data: {
      outcome: voicemail ? "VOICEMAIL" : input.outcome,
      detail: input.detail ?? attempt.detail,
      voicemail,
    },
  });
  await prisma.campaignContact.update({
    where: { id: attempt.campaignContactId },
    data: {
      status,
      lastOutcome: voicemail ? "VOICEMAIL" : input.outcome,
    },
  });
  await refreshCampaignStatus(
    ctx,
    attempt.campaignContact.campaignId,
    attempt.campaignContact.campaign.maxAttempts,
  );
  return attempt;
}

export async function recordOutboundOptOut(
  ctx: TenantContext,
  phoneInput: string,
  now = new Date(),
) {
  const phone = parseUsE164(phoneInput);
  if (!phone.ok) return { ok: false as const, error: phone.error };
  await addDncEntry(ctx, phone.e164, "opted out on a call");

  const contacts = await prisma.contact.findMany({
    where: { ...tenantWhere(ctx), phoneE164: phone.e164 },
    select: { id: true },
  });
  const ids = contacts.map((contact) => contact.id);
  if (ids.length > 0) {
    await prisma.consentRecord.updateMany({
      where: {
        ...tenantWhere(ctx),
        contactId: { in: ids },
        channel: "OUTBOUND_VOICE",
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
    await prisma.campaignContact.updateMany({
      where: {
        contactId: { in: ids },
        campaign: tenantWhere(ctx),
      },
      data: {
        status: "OPTED_OUT",
        optOutAt: now,
        lastOutcome: "opted out",
      },
    });
  }
  return { ok: true as const, phoneE164: phone.e164 };
}

export async function exportCampaignCsv(ctx: TenantContext, campaignId: string) {
  const campaign = await getCampaign(ctx, campaignId);
  if (!campaign) return null;
  const header = [
    "phone",
    "name",
    "external_id",
    "status",
    "attempts",
    "last_outcome",
    "opt_out",
    "opt_out_at",
  ];
  const lines = [header.join(",")];
  for (const row of campaign.contacts) {
    lines.push(
      [
        row.contact.phoneE164,
        row.contact.fullName ?? "",
        row.contact.externalId ?? "",
        row.status,
        String(row.attemptCount),
        row.lastOutcome ?? "",
        row.status === "OPTED_OUT" ? "yes" : "no",
        row.optOutAt ? row.optOutAt.toISOString() : "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}
