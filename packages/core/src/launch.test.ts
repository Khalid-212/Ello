import { prisma } from "@ello/db";
import { FakeTelephonyProvider } from "@ello/telephony";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createBusinessWithDefaults } from "./business";
import { saveAgentGuide, saveOffering, saveOpeningHours } from "./catalog";
import { getLaunchStatus, goLive, launchStatusFor, takeOffline } from "./launch";
import {
  assignAvailableNumber,
  getAssignedNumber,
  releaseAssignedNumber,
  saveNumberForwarding,
  searchAvailableNumbers,
} from "./numbers";
import { getPublicLine } from "./public-line";
import { resetAppDatabase } from "./test/db";
import type { TenantContext } from "./tenancy";

async function shop(role: TenantContext["role"] = "owner") {
  const created = await createBusinessWithDefaults({
    name: "Launch Shop",
    slug: `launch-${Math.random().toString(36).slice(2, 10)}`,
    timezone: "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main St",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
  });
  return {
    business: created.business,
    ctx: { ...created.context, role, actor: "user" as const, userId: "user-1" },
  };
}

async function finishCatalog(ctx: TenantContext) {
  await saveOpeningHours(
    ctx,
    [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      closed: dayOfWeek === 0 || dayOfWeek === 6,
      openTime: "09:00",
      closeTime: "17:00",
    })),
  );
  await saveOffering(ctx, {
    name: "Consult",
    description: "A short visit",
    kind: "INFO",
    priceKind: "FIXED",
    priceDollars: "40",
  });
  await saveAgentGuide(ctx, {
    greeting: "Hello, you've reached Launch Shop. How can I help you today?",
    disclosureEnabled: false,
    knowledge: "",
  });
}

describe("launch and numbers", () => {
  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("lets a catalog-ready business go live without a number", async () => {
    const ready = launchStatusFor({
      name: "Launch Shop",
      status: "DRAFT",
      addressLine1: "1 Main",
      city: "Austin",
      postalCode: "78701",
      hoursConfirmedAt: new Date(),
      bookingSettingsConfirmedAt: null,
      services: [{ active: true, kind: "INFO" }],
      greeting: "Hello, you've reached Launch Shop.",
      hasNumber: false,
      hasTestCall: false,
    });
    expect(ready.canGoLive).toBe(true);
    expect(ready.missing.map((step) => step.id)).toEqual([
      "number",
      "test",
      "live",
    ]);
  });

  it("assigns a fake number, isolates tenants, and releases with confirmation", async () => {
    const owner = await shop();
    const other = await shop();
    const staff = { ...owner.ctx, role: "staff" as const };
    const provider = new FakeTelephonyProvider();

    await expect(searchAvailableNumbers(staff, "512", provider)).rejects.toThrow(
      /owner or admin/,
    );

    const found = await searchAvailableNumbers(owner.ctx, "512", provider);
    expect(found.length).toBeGreaterThan(0);
    const assigned = await assignAvailableNumber(
      owner.ctx,
      { areaCode: "512", providerNumberId: found[0]!.providerNumberId },
      provider,
    );
    expect(assigned.businessId).toBe(owner.business.id);
    await expect(
      assignAvailableNumber(
        owner.ctx,
        { areaCode: "512", providerNumberId: found[1]!.providerNumberId },
        provider,
      ),
    ).rejects.toThrow(/Release the current number/);

    await expect(getAssignedNumber(other.ctx)).resolves.toBeNull();
    await expect(
      releaseAssignedNumber(other.ctx, true, provider),
    ).rejects.toThrow(/No number is assigned/);

    await saveNumberForwarding(owner.ctx, "5125550199");
    await expect(getAssignedNumber(owner.ctx)).resolves.toMatchObject({
      forwardedFromE164: "+15125550199",
    });

    await expect(
      releaseAssignedNumber(owner.ctx, false, provider),
    ).rejects.toThrow(/Confirm release/);
    await releaseAssignedNumber(owner.ctx, true, provider);
    await expect(getAssignedNumber(owner.ctx)).resolves.toBeNull();

    const audit = await prisma.auditLog.findMany({
      where: { businessId: owner.business.id },
      orderBy: { createdAt: "asc" },
    });
    expect(audit.map((row) => row.action)).toEqual([
      "business.number.assign",
      "business.number.forward",
      "business.number.release",
    ]);
  });

  it("goes live without a number and take offline closes the public line", async () => {
    const owner = await shop();
    const staff = { ...owner.ctx, role: "staff" as const };
    await expect(goLive(owner.ctx)).rejects.toThrow(/hours|offering|setup/i);

    await finishCatalog(owner.ctx);
    await expect(goLive(staff)).rejects.toThrow(/owner or admin/);
    const live = await goLive(owner.ctx);
    expect(live?.live).toBe(true);
    await expect(getPublicLine(owner.business.slug)).resolves.toMatchObject({
      slug: owner.business.slug,
    });

    await takeOffline(owner.ctx);
    await expect(getPublicLine(owner.business.slug)).resolves.toBeNull();
    const status = await getLaunchStatus(owner.ctx);
    expect(status?.status).toBe("DRAFT");
  });
});
