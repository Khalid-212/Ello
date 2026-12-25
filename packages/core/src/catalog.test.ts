import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createBooking, getAvailability } from "./booking";
import { createBusinessWithDefaults } from "./business";
import {
  formatOfferingPrice,
  getSetupStatus,
  saveAgentGuide,
  saveBookingSettings,
  saveOffering,
  saveOpeningHours,
  setMenuEnabled,
  setupStatusFor,
  splitOfferingsForMenu,
  updateBusinessProfile,
} from "./catalog";
import { executeAgentTool } from "./agent-tools";
import { resetAppDatabase } from "./test/db";
import type { TenantContext } from "./tenancy";

async function shop(role: TenantContext["role"] = "owner") {
  const created = await createBusinessWithDefaults({
    name: "Catalog Shop",
    slug: `catalog-${Math.random().toString(36).slice(2, 10)}`,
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

describe("catalog setup", () => {
  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("formats fixed, starting, and inspection prices", () => {
    expect(formatOfferingPrice("FIXED", 1250)).toBe("$12.50");
    expect(formatOfferingPrice("FROM", 4900)).toBe("from $49");
    expect(formatOfferingPrice("AFTER_INSPECTION", null)).toBe(
      "Price after inspection",
    );
  });

  it("does not treat default hours as confirmed", async () => {
    const { business, ctx } = await shop();
    const status = await getSetupStatus(ctx);
    expect(business.hoursConfirmedAt).toBeNull();
    expect(status?.complete).toBe(false);
    expect(status?.missing.map((step) => step.id)).toEqual([
      "hours",
      "offerings",
    ]);
  });

  it("adds a booking step only after a bookable offering exists", () => {
    const infoOnly = setupStatusFor({
      addressLine1: "1 Main",
      city: "Austin",
      postalCode: "78701",
      hoursConfirmedAt: new Date(),
      bookingSettingsConfirmedAt: null,
      services: [{ active: true, kind: "INFO" }],
    });
    expect(infoOnly.complete).toBe(true);

    const bookable = setupStatusFor({
      addressLine1: "1 Main",
      city: "Austin",
      postalCode: "78701",
      hoursConfirmedAt: new Date(),
      bookingSettingsConfirmedAt: null,
      services: [{ active: true, kind: "BOOKABLE" }],
    });
    expect(bookable.missing.map((step) => step.id)).toEqual(["booking"]);
  });

  it("rejects staff edits and invalid offering prices", async () => {
    const owner = await shop("owner");
    const staff = { ...owner.ctx, role: "staff" as const };
    await expect(
      saveOffering(staff, {
        name: "Latte",
        description: "House latte",
        kind: "INFO",
        priceKind: "FIXED",
        priceDollars: "4.50",
      }),
    ).rejects.toThrow(/owner or admin/);

    await expect(
      saveOffering(owner.ctx, {
        name: "Latte",
        description: "House latte",
        kind: "INFO",
        priceKind: "FIXED",
      }),
    ).rejects.toThrow(/price/);
  });

  it("keeps information-only items out of booking", async () => {
    const { ctx } = await shop();
    await saveOpeningHours(ctx, [
      { dayOfWeek: 0, closed: true },
      { dayOfWeek: 1, closed: false, openTime: "08:00", closeTime: "18:00" },
      { dayOfWeek: 2, closed: false, openTime: "08:00", closeTime: "18:00" },
      { dayOfWeek: 3, closed: false, openTime: "08:00", closeTime: "18:00" },
      { dayOfWeek: 4, closed: false, openTime: "08:00", closeTime: "18:00" },
      { dayOfWeek: 5, closed: false, openTime: "08:00", closeTime: "18:00" },
      { dayOfWeek: 6, closed: true },
    ]);
    const item = await saveOffering(ctx, {
      name: "Seasonal soup",
      description: "Ask what is on today.",
      kind: "INFO",
      priceKind: "FROM",
      priceDollars: "8",
    });

    const availability = await getAvailability(ctx, {
      serviceSlug: item.slug,
      date: "2026-01-12",
    });
    expect(availability.ok).toBe(false);
    if (availability.ok) return;
    expect(availability.code).toBe("NOT_BOOKABLE");

    const booked = await createBooking(ctx, {
      customerName: "Sam",
      customerPhone: "5125550199",
      serviceSlug: item.slug,
      date: "2026-01-12",
      time: "10:00",
    });
    expect(booked.ok).toBe(false);
    expect(await prisma.appointment.count()).toBe(0);

    const listed = await executeAgentTool(
      "list_services",
      {},
      { tenant: { ...ctx, role: "call", actor: "call" } },
    );
    expect(listed).toMatchObject({
      ok: true,
      services: [
        expect.objectContaining({
          slug: item.slug,
          bookable: false,
          price: "from $8",
        }),
      ],
    });
  });

  it("does not update another business offering", async () => {
    const first = await shop();
    const second = await shop();
    const item = await saveOffering(first.ctx, {
      name: "Oil change",
      description: "Oil and filter",
      kind: "BOOKABLE",
      priceKind: "FROM",
      priceDollars: "49",
      durationMinutes: 45,
    });

    await expect(
      saveOffering(second.ctx, {
        id: item.id,
        name: "Hijacked",
        description: "Should not save",
        kind: "BOOKABLE",
        priceKind: "FIXED",
        priceDollars: "1",
        durationMinutes: 30,
      }),
    ).rejects.toThrow(/not found/);
  });

  it("confirms hours and booking settings for an owner", async () => {
    const { ctx } = await shop();
    await updateBusinessProfile(ctx, {
      name: "Catalog Shop",
      timezone: "America/Chicago",
      phone: "5125550100",
      addressLine1: "9 Congress",
      city: "Austin",
      region: "TX",
      postalCode: "78701",
    });
    await saveOffering(ctx, {
      name: "Table for two",
      description: "Dinner seating",
      kind: "BOOKABLE",
      priceKind: "AFTER_INSPECTION",
      durationMinutes: 90,
    });
    await saveOpeningHours(
      ctx,
      [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        closed: dayOfWeek === 0,
        openTime: dayOfWeek === 0 ? null : "09:00",
        closeTime: dayOfWeek === 0 ? null : "17:00",
      })),
    );
    await saveBookingSettings(ctx, {
      slotIntervalMinutes: 30,
      leadTimeMinutes: 60,
      maxDaysAhead: 30,
      concurrentCapacity: 2,
    });
    const status = await getSetupStatus(ctx);
    expect(status?.complete).toBe(true);
  });

  it("groups information-only items into the menu only when it is on", () => {
    const items = [
      { name: "Haircut", kind: "BOOKABLE" },
      { name: "Latte", kind: "INFO" },
    ];
    expect(splitOfferingsForMenu(items, false)).toEqual({
      offerings: items,
      menu: [],
    });
    expect(splitOfferingsForMenu(items, true)).toEqual({
      offerings: [{ name: "Haircut", kind: "BOOKABLE" }],
      menu: [{ name: "Latte", kind: "INFO" }],
    });
  });

  it("lets an owner save greeting, disclosure, and the general guide", async () => {
    const owner = await shop("owner");
    const staff = { ...owner.ctx, role: "staff" as const };
    await expect(
      saveAgentGuide(staff, {
        greeting: "Hello, you've reached Catalog Shop. How can I help you today?",
        disclosureEnabled: true,
        knowledge: "Parking is behind the shop.",
      }),
    ).rejects.toThrow(/owner or admin/);

    const saved = await saveAgentGuide(owner.ctx, {
      greeting: "Hello, you've reached Catalog Shop. How can I help you today?",
      disclosureEnabled: true,
      knowledge: "Parking is behind the shop.",
    });
    expect(saved.greeting).toBe(
      "Hello, you've reached Catalog Shop. How can I help you today?",
    );
    expect(saved.disclosure).toBe("I'm an AI assistant for this business.");
    expect(saved.knowledge).toBe("Parking is behind the shop.");

    const cleared = await saveAgentGuide(owner.ctx, {
      greeting: "Thanks for calling Catalog Shop. How can I help?",
      disclosureEnabled: false,
      knowledge: "  ",
    });
    expect(cleared.disclosure).toBeNull();
    expect(cleared.knowledge).toBeNull();
  });

  it("lets an owner turn the menu on and rejects staff", async () => {
    const owner = await shop("owner");
    const staff = { ...owner.ctx, role: "staff" as const };
    expect(owner.business.menuEnabled).toBe(false);

    await expect(setMenuEnabled(staff, true)).rejects.toThrow(/owner or admin/);
    const updated = await setMenuEnabled(owner.ctx, true);
    expect(updated.menuEnabled).toBe(true);

    const item = await saveOffering(owner.ctx, {
      name: "Latte",
      description: "House latte",
      kind: "INFO",
      priceKind: "FIXED",
      priceDollars: "4.50",
    });
    const listed = await executeAgentTool(
      "list_services",
      {},
      { tenant: { ...owner.ctx, role: "call", actor: "call" } },
    );
    expect(listed).toMatchObject({
      ok: true,
      services: [
        expect.objectContaining({
          slug: item.slug,
          kind: "INFO",
          bookable: false,
        }),
      ],
    });

    const availability = await getAvailability(owner.ctx, {
      serviceSlug: item.slug,
      date: "2026-01-12",
    });
    expect(availability.ok).toBe(false);
    if (!availability.ok) {
      expect(availability.code).toBe("NOT_BOOKABLE");
    }
  });
});
