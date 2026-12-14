import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@ello/db";
import {
  canPlaceOutboundCall,
  importTextaContacts,
  parseTextaContactsCsv,
} from "./contacts";
import { createBusinessWithDefaults } from "./business";
import { resetAppDatabase } from "./test/db";

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetAppDatabase();
});

describe("parseTextaContactsCsv", () => {
  it("parses phone, optional name, and consent", () => {
    const csv = [
      "phone,name,consent_outbound_voice,consent_at",
      "5125550142,Jane Doe,yes,2026-01-15",
      "+1 (512) 555-0199,,no,",
    ].join("\n");
    const { rows, errors } = parseTextaContactsCsv(csv);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      phoneE164: "+15125550142",
      fullName: "Jane Doe",
      consentOutboundVoice: true,
    });
    expect(rows[1]).toMatchObject({
      phoneE164: "+15125550199",
      fullName: null,
      consentOutboundVoice: false,
    });
  });

  it("rejects rows without a usable phone", () => {
    const csv = "phone\nbad\n5125550142";
    const { rows, errors } = parseTextaContactsCsv(csv);
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(2);
  });
});

describe("importTextaContacts + compliance gate", () => {
  it("imports contacts and blocks dials without consent or on DNC", async () => {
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
    const ctx = created.context;

    const result = await importTextaContacts(
      ctx,
      [
        "phone,name,consent_outbound_voice",
        "5125550142,Jane,yes",
        "5125550199,No Consent,no",
      ].join("\n"),
    );
    expect(result.imported).toBe(2);
    expect(result.consentsGranted).toBe(1);

    const withConsent = await prisma.contact.findFirstOrThrow({
      where: { businessId: ctx.businessId, phoneE164: "+15125550142" },
    });
    const withoutConsent = await prisma.contact.findFirstOrThrow({
      where: { businessId: ctx.businessId, phoneE164: "+15125550199" },
    });

    const midday = new Date("2026-06-15T16:00:00.000Z"); // 11am Chicago CDT
    const justBeforeOpen = new Date("2026-01-15T13:59:00.000Z"); // 7:59am CST
    const open = new Date("2026-01-15T14:00:00.000Z"); // 8:00am CST
    const justBeforeClose = new Date("2026-06-16T01:59:00.000Z"); // 8:59pm CDT
    const closed = new Date("2026-06-16T02:00:00.000Z"); // 9:00pm CDT
    expect(
      await canPlaceOutboundCall(ctx, withConsent.id, midday, "America/Chicago"),
    ).toMatchObject({ ok: true });
    expect(
      await canPlaceOutboundCall(
        ctx,
        withConsent.id,
        justBeforeOpen,
        "America/Chicago",
      ),
    ).toMatchObject({ ok: false, reason: /calling hours/i });
    expect(
      await canPlaceOutboundCall(ctx, withConsent.id, open, "America/Chicago"),
    ).toMatchObject({ ok: true });
    expect(
      await canPlaceOutboundCall(
        ctx,
        withConsent.id,
        justBeforeClose,
        "America/Chicago",
      ),
    ).toMatchObject({ ok: true });
    expect(
      await canPlaceOutboundCall(ctx, withConsent.id, closed, "America/Chicago"),
    ).toMatchObject({ ok: false, reason: /calling hours/i });
    expect(
      await canPlaceOutboundCall(
        ctx,
        withoutConsent.id,
        midday,
        "America/Chicago",
      ),
    ).toMatchObject({ ok: false, reason: /consent/i });

    await prisma.dncEntry.create({
      data: {
        businessId: ctx.businessId,
        phoneE164: withConsent.phoneE164,
        reason: "opted out",
      },
    });
    expect(
      await canPlaceOutboundCall(ctx, withConsent.id, midday, "America/Chicago"),
    ).toMatchObject({ ok: false, reason: /DNC/i });
  });
});
