import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@ello/db";
import { executeAgentTool } from "./agent-tools";
import { createBusinessWithDefaults } from "./business";
import {
  createCampaign,
  exportCampaignCsv,
  prepareCampaign,
  startCampaign,
  type OutboundDialRequest,
  type OutboundDialResult,
} from "./campaigns";
import { importTextaContacts } from "./contacts";
import { resetAppDatabase } from "./test/db";
import type { TenantContext } from "./tenancy";

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetAppDatabase();
});

const MIDDAY = new Date("2026-06-15T16:00:00.000Z"); // 11:00 America/Chicago
const NIGHT = new Date("2026-06-16T04:00:00.000Z"); // 11:00pm America/Chicago

async function shop() {
  const created = await createBusinessWithDefaults({
    slug: `shop-${Math.random().toString(36).slice(2, 10)}`,
    name: "Little Cuts",
    timezone: "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
  });
  const ctx: TenantContext = {
    ...created.context,
    role: "owner",
    actor: "user",
  };
  await prisma.phoneNumber.create({
    data: {
      e164: "+15125550100",
      provider: "fake",
      status: "ASSIGNED",
      businessId: ctx.businessId,
    },
  });
  await importTextaContacts(
    ctx,
    [
      "phone,name,consent_outbound_voice,tags",
      "5125550142,Jane,yes,vip",
      "5125550199,No Consent,no,vip",
    ].join("\n"),
  );
  const number = await prisma.phoneNumber.findFirstOrThrow({
    where: { businessId: ctx.businessId },
  });
  return { ctx, fromNumberId: number.id };
}

function fakeDialer(overrides: Record<string, OutboundDialResult> = {}) {
  const requests: OutboundDialRequest[] = [];
  return {
    requests,
    dialer: {
      async place(request: OutboundDialRequest) {
        requests.push(request);
        return (
          overrides[request.toE164] ?? {
            placed: true,
            providerCallId: `fake_${requests.length}`,
            finalOutcome: "COMPLETED",
          }
        );
      },
    },
  };
}

describe("campaigns", () => {
  it("refuses to dial without a dialer, and never dials a blocked contact", async () => {
    const { ctx, fromNumberId } = await shop();
    const created = await createCampaign(ctx, {
      name: "Spring cut",
      offerText: "20% off a first cut",
      script: "Mention the kids' cut.",
      fromNumberId,
      segment: { consentOnly: false },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const held = await startCampaign(ctx, created.campaignId, { now: MIDDAY });
    expect(held).toMatchObject({ ok: false, code: "LIVE_DIALS_DISABLED" });
    expect(
      await prisma.call.count({ where: { businessId: ctx.businessId, source: "OUTBOUND" } }),
    ).toBe(0);

    const jane = await prisma.contact.findFirstOrThrow({
      where: { businessId: ctx.businessId, phoneE164: "+15125550142" },
    });
    await prisma.dncEntry.create({
      data: { businessId: ctx.businessId, phoneE164: jane.phoneE164, reason: "test" },
    });

    const { dialer, requests } = fakeDialer();
    const started = await startCampaign(ctx, created.campaignId, {
      dialer,
      now: MIDDAY,
    });
    expect(started.ok).toBe(true);
    expect(requests).toEqual([]);
    const rows = await prisma.campaignContact.findMany({
      where: { campaignId: created.campaignId },
      include: { contact: true, attempts: true },
    });
    expect(rows.every((row) => row.status === "SKIPPED")).toBe(true);
    expect(rows.every((row) => row.attempts.length === 1)).toBe(true);
  });

  it("dials only inside the window and records voicemail retries, opt-out, and the export", async () => {
    const { ctx, fromNumberId } = await shop();
    const created = await createCampaign(ctx, {
      name: "Spring cut",
      offerText: "20% off a first cut",
      script: "Mention the kids' cut.",
      fromNumberId,
      maxAttempts: 2,
      concurrency: 2,
      windowStartHour: 6,
      windowEndHour: 23,
      segment: { tag: "vip", consentOnly: true },
    });
    expect(created).toMatchObject({
      ok: true,
      attached: 1,
      window: { startHour: 8, endHour: 21 },
    });
    if (!created.ok) return;

    const night = fakeDialer();
    const atNight = await startCampaign(ctx, created.campaignId, {
      dialer: night.dialer,
      now: NIGHT,
    });
    expect(atNight).toMatchObject({ ok: true, dialed: 0, waitingForHours: 1 });
    expect(night.requests).toEqual([]);

    const first = fakeDialer({
      "+15125550142": {
        placed: true,
        providerCallId: "vm_1",
        voicemail: true,
      },
    });
    const voicemail = await startCampaign(ctx, created.campaignId, {
      dialer: first.dialer,
      now: MIDDAY,
    });
    expect(voicemail).toMatchObject({ ok: true, dialed: 1, voicemails: 1 });
    expect(first.requests[0]?.variables).toMatchObject({
      customer_name: "Jane",
      offer: "20% off a first cut",
      campaign_script: "Mention the kids' cut.",
    });
    const afterVm = await prisma.campaignContact.findFirstOrThrow({
      where: { campaignId: created.campaignId },
    });
    expect(afterVm.status).toBe("PENDING");
    expect(afterVm.attemptCount).toBe(1);
    expect(afterVm.lastOutcome).toBe("VOICEMAIL");

    const second = fakeDialer();
    const done = await startCampaign(ctx, created.campaignId, {
      dialer: second.dialer,
      now: MIDDAY,
    });
    expect(done).toMatchObject({ ok: true, dialed: 1, status: "DONE" });
    expect(
      await prisma.call.count({
        where: { businessId: ctx.businessId, source: "OUTBOUND" },
      }),
    ).toBe(2);

    const opted = await executeAgentTool(
      "opt_out",
      { callerPhone: "5125550142" },
      { tenant: ctx },
    );
    expect(opted).toMatchObject({ ok: true, phoneE164: "+15125550142" });
    const csv = await exportCampaignCsv(ctx, created.campaignId);
    expect(csv).toContain("opt_out");
    expect(csv).toContain("+15125550142");
    expect(csv).toContain("OPTED_OUT");
    expect(csv).toContain(",yes,");

    const again = fakeDialer();
    await startCampaign(ctx, created.campaignId, { dialer: again.dialer, now: MIDDAY });
    expect(again.requests).toEqual([]);
    expect(
      await prisma.dncEntry.findUnique({
        where: {
          businessId_phoneE164: {
            businessId: ctx.businessId,
            phoneE164: "+15125550142",
          },
        },
      }),
    ).toBeTruthy();
  });

  it("lets a staff member view but not create", async () => {
    const { ctx } = await shop();
    const staff: TenantContext = { ...ctx, role: "staff" };
    const created = await createCampaign(staff, {
      name: "Nope",
      offerText: "Offer",
    });
    expect(created).toMatchObject({ ok: false });
    const prepared = await prepareCampaign(ctx, "missing");
    expect(prepared).toMatchObject({ ok: false });
  });
});
