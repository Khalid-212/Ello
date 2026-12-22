import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  cancelBooking,
  createBooking,
  getAppointment,
  getAvailability,
  rescheduleBooking,
} from "./booking";
import { createBusinessWithDefaults, getStaffDashboard } from "./business";
import { createCall, getCall } from "./calls";
import { resetAppDatabase } from "./test/db";
import type { TenantContext } from "./tenancy";
import { zonedDateTime, type Clock } from "./time";

function clockAt(iso: string): Clock {
  return { now: () => new Date(iso) };
}

const CHICAGO_BEFORE_JAN12 = clockAt("2026-01-11T16:00:00.000Z");

async function resetDatabase() {
  await resetAppDatabase();
}

async function shop(options?: {
  timezone?: string;
  capacity?: number;
  leadTimeMinutes?: number;
  maxDaysAhead?: number;
  durationMinutes?: number;
  allDay?: boolean;
  field?: boolean;
  slug?: string;
}) {
  const created = await createBusinessWithDefaults({
    name: "Test Shop",
    slug: options?.slug ?? `shop-${Math.random().toString(36).slice(2, 10)}`,
    timezone: options?.timezone ?? "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main St",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
    leadTimeMinutes: options?.leadTimeMinutes ?? 0,
    maxDaysAhead: options?.maxDaysAhead ?? 60,
    concurrentCapacity: options?.capacity ?? 1,
  });

  if (options?.allDay) {
    await prisma.openingHour.updateMany({
      where: { businessId: created.business.id },
      data: { closed: false, openTime: "00:00", closeTime: "23:00" },
    });
  } else {
    await prisma.openingHour.updateMany({
      where: {
        businessId: created.business.id,
        dayOfWeek: { in: [1, 2, 3, 4, 5] },
      },
      data: { closed: false, openTime: "08:00", closeTime: "18:00" },
    });
    await prisma.openingHour.updateMany({
      where: { businessId: created.business.id, dayOfWeek: 6 },
      data: { closed: false, openTime: "08:30", closeTime: "13:00" },
    });
  }

  const service = await prisma.service.create({
    data: {
      businessId: created.business.id,
      slug: "oil-change",
      name: "Oil change",
      description: "Oil and filter",
      durationMinutes: options?.durationMinutes ?? 45,
      kind: "BOOKABLE",
      priceKind: "FROM",
      priceCents: 4900,
      sortOrder: 1,
    },
  });

  if (options?.field !== false) {
    await prisma.bookingFieldDefinition.create({
      data: {
        businessId: created.business.id,
        key: "vehicle_registration",
        label: "Vehicle registration",
        type: "TEXT",
        required: true,
        sortOrder: 1,
      },
    });
  }

  return { ...created, service, ctx: created.context };
}

function book(
  ctx: TenantContext,
  params: {
    time: string;
    date?: string;
    phone?: string;
    name?: string;
    registration?: string;
    callId?: string;
    clock?: Clock;
  },
) {
  return createBooking(
    ctx,
    {
      customerName: params.name ?? "Test Caller",
      customerPhone: params.phone ?? "5125550101",
      serviceSlug: "oil-change",
      date: params.date ?? "2026-01-12",
      time: params.time,
      fieldValues: { vehicle_registration: params.registration ?? "TX4K9L2" },
      callId: params.callId,
    },
    params.clock ?? CHICAGO_BEFORE_JAN12,
  );
}

beforeEach(async () => {
  try {
    await resetDatabase();
  } catch (error) {
    throw new Error(
      `Could not reach the test database at ${process.env.DATABASE_URL}. Start it with: docker compose up -d`,
      { cause: error },
    );
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("O2 defaults", () => {
  it("seeds Mon–Fri 9–5 hours and an agent greeting when a business is created", async () => {
    const { business } = await createBusinessWithDefaults({
      name: "Plain Office",
      slug: "plain-office",
      timezone: "America/New_York",
      phone: "+12125550100",
      addressLine1: "10 Broadway",
      city: "New York",
      region: "NY",
      postalCode: "10004",
    });
    const hours = await prisma.openingHour.findMany({
      where: { businessId: business.id },
      orderBy: { dayOfWeek: "asc" },
    });
    const monday = hours.find((row) => row.dayOfWeek === 1);
    const sunday = hours.find((row) => row.dayOfWeek === 0);
    expect(monday).toMatchObject({
      closed: false,
      openTime: "09:00",
      closeTime: "17:00",
    });
    expect(sunday?.closed).toBe(true);
    const agent = await prisma.agentConfig.findFirst({
      where: { businessId: business.id },
    });
    expect(agent?.greeting).toBe(
      "Hello, you've reached Plain Office. How can I help you today?",
    );
    expect(agent?.greeting).not.toMatch(/\bEllo\b|AI assistant/i);
    expect(agent?.disclosure).toBeNull();
  });
});

describe("B1 availability window", () => {
  it("returns weekday 30-minute oil-change slots from 08:00 through 17:00", async () => {
    const { ctx } = await shop();
    const result = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots[0]).toBe("08:00");
    expect(result.slots.at(-1)).toBe("17:00");
    expect(result.slots).toHaveLength(19);
    expect(result.slots).not.toContain("17:30");
  });

  it("returns no slots on Sunday when the shop is closed", async () => {
    const { ctx } = await shop();
    const result = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-11" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([]);
    expect(result.message).toMatch(/closed/i);
  });

  it("ends Saturday oil-change slots at 12:00", async () => {
    const { ctx } = await shop();
    const result = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-10" },
      clockAt("2026-01-08T16:00:00.000Z"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots[0]).toBe("08:30");
    expect(result.slots.at(-1)).toBe("12:00");
  });

  it("hides slots inside lead time and dates past maxDaysAhead", async () => {
    const { ctx } = await shop({ leadTimeMinutes: 60, maxDaysAhead: 7 });
    const morning = clockAt("2026-01-12T14:30:00.000Z"); // 08:30 CST
    const sameDay = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      morning,
    );
    expect(sameDay.ok).toBe(true);
    if (!sameDay.ok) return;
    expect(sameDay.slots).not.toContain("08:00");
    expect(sameDay.slots).not.toContain("09:00");
    expect(sameDay.slots).toContain("09:30");

    const tooFar = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-21" },
      morning,
    );
    expect(tooFar.ok).toBe(false);
    if (tooFar.ok) return;
    expect(tooFar.code).toBe("OUTSIDE_WINDOW");
  });

  it("returns no slots on a closure date", async () => {
    const { ctx, business } = await shop();
    await prisma.closureDate.create({
      data: {
        businessId: business.id,
        date: new Date("2026-01-12T00:00:00.000Z"),
        reason: "Inventory",
      },
    });
    const result = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([]);
    expect(result.message).toMatch(/closed/i);
  });

  it("rejects an unknown service and a malformed date", async () => {
    const { ctx } = await shop();
    const unknown = await getAvailability(
      ctx,
      { serviceSlug: "not-a-service", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(unknown.ok).toBe(false);
    const badDate = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "12-01-2026" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(badDate.ok).toBe(false);
  });
});

describe("B2 time zones and DST", () => {
  it("stores Chicago winter and summer 09:00 at different UTC instants", async () => {
    const { ctx } = await shop();
    const winter = await book(ctx, {
      time: "09:00",
      date: "2026-01-12",
      clock: clockAt("2026-01-05T16:00:00.000Z"),
    });
    expect(winter.ok).toBe(true);
    if (!winter.ok) return;
    expect(winter.appointment.startsAt.toISOString()).toBe(
      "2026-01-12T15:00:00.000Z",
    );

    const summer = await book(ctx, {
      time: "09:00",
      date: "2026-07-13",
      phone: "5125550102",
      clock: clockAt("2026-07-06T16:00:00.000Z"),
    });
    expect(summer.ok).toBe(true);
    if (!summer.ok) return;
    expect(summer.appointment.startsAt.toISOString()).toBe(
      "2026-07-13T14:00:00.000Z",
    );
  });

  it("computes 09:00 in New York differently from Chicago", async () => {
    const york = await shop({ timezone: "America/New_York", slug: "york-shop" });
    const booked = await book(york.ctx, {
      time: "09:00",
      date: "2026-01-12",
      clock: clockAt("2026-01-05T16:00:00.000Z"),
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;
    expect(booked.appointment.startsAt.toISOString()).toBe(
      "2026-01-12T14:00:00.000Z",
    );
  });

  it("skips the spring-forward gap and keeps unique fall-back labels", async () => {
    const { ctx } = await shop({
      allDay: true,
      durationMinutes: 30,
    });
    const spring = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-03-08" },
      clockAt("2026-03-07T16:00:00.000Z"),
    );
    expect(spring.ok).toBe(true);
    if (!spring.ok) return;
    expect(spring.slots).toContain("01:30");
    expect(spring.slots).not.toContain("02:00");
    expect(spring.slots).not.toContain("02:30");
    expect(spring.slots).toContain("03:00");

    const fall = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-11-01" },
      clockAt("2026-10-31T16:00:00.000Z"),
    );
    expect(fall.ok).toBe(true);
    if (!fall.ok) return;
    expect(fall.slots.filter((slot) => slot === "01:30")).toHaveLength(1);
    expect(new Set(fall.slots).size).toBe(fall.slots.length);
  });
});

describe("B3 capacity", () => {
  it("hides a slot once overlapping confirmed bookings fill capacity", async () => {
    const { ctx } = await shop({ capacity: 1 });
    const booked = await book(ctx, { time: "10:00" });
    expect(booked.ok).toBe(true);

    const result = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).not.toContain("09:30");
    expect(result.slots).not.toContain("10:00");
    expect(result.slots).not.toContain("10:30");
    expect(result.slots).toContain("09:00");
    expect(result.slots).toContain("11:00");
  });

  it("still offers a slot while overlapping bookings are below capacity", async () => {
    const { ctx } = await shop({ capacity: 2 });
    expect((await book(ctx, { time: "10:00", phone: "5125550101" })).ok).toBe(true);
    const afterOne = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(afterOne.ok).toBe(true);
    if (!afterOne.ok) return;
    expect(afterOne.slots).toContain("10:00");

    expect((await book(ctx, { time: "10:00", phone: "5125550102" })).ok).toBe(true);
    const afterTwo = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(afterTwo.ok).toBe(true);
    if (!afterTwo.ok) return;
    expect(afterTwo.slots).not.toContain("10:00");
  });
});

describe("B4 concurrent last slot", () => {
  it("lets exactly one of two concurrent bookings win", async () => {
    const { ctx } = await shop({ capacity: 1 });
    const results = await Promise.all([
      book(ctx, { time: "11:00", phone: "5125550101", name: "First" }),
      book(ctx, { time: "11:00", phone: "5125550102", name: "Second" }),
    ]);
    const wins = results.filter((row) => row.ok);
    const losses = results.filter((row) => !row.ok);
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);
    if (losses[0]?.ok) return;
    expect(losses[0]?.code).toBe("SLOT_TAKEN");
  });
});

describe("B5 field validation", () => {
  it("rejects missing required fields without writing a row", async () => {
    const { ctx } = await shop({ field: true });
    const result = await createBooking(
      ctx,
      {
        customerName: "Ada",
        customerPhone: "5125550101",
        serviceSlug: "oil-change",
        date: "2026-01-12",
        time: "11:00",
        fieldValues: {},
      },
      CHICAGO_BEFORE_JAN12,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("INVALID_FIELDS");
    expect(result.fields?.vehicle_registration).toBe("required");
    expect(await prisma.appointment.count()).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
  });
});

describe("B6 customer matching", () => {
  it("reuses the customer with the same (businessId, phoneE164)", async () => {
    const { ctx } = await shop();
    const first = await book(ctx, { time: "09:00", phone: "5125550199", name: "Ada" });
    const second = await book(ctx, { time: "11:00", phone: "(512) 555-0199", name: "Ada Lovelace" });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.appointment.customerId).toBe(first.appointment.customerId);
    expect(await prisma.customer.count()).toBe(1);
    expect(second.appointment.customer.fullName).toBe("Ada Lovelace");
  });
});

describe("B7 reference and callId", () => {
  it("stores a speakable per-business reference and the originating call", async () => {
    const { ctx } = await shop();
    const call = await createCall(ctx, { source: "WEB_TEST" });
    expect(call).not.toBeNull();
    const result = await book(ctx, { time: "11:00", callId: call!.id });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.appointment.reference).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    expect(result.appointment.callId).toBe(call!.id);
  });
});

describe("B8 reschedule and cancel", () => {
  it("requires the caller phone to match and frees the slot", async () => {
    const { ctx } = await shop();
    const booked = await book(ctx, { time: "10:00", phone: "5125550101" });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;

    const callCtx: TenantContext = {
      businessId: ctx.businessId,
      role: "call",
      actor: "call",
    };
    const wrong = await cancelBooking(callCtx, {
      reference: booked.appointment.reference,
      callerPhone: "5125550999",
    });
    expect(wrong.ok).toBe(false);
    if (wrong.ok) return;
    expect(wrong.code).toBe("PHONE_MISMATCH");

    const moved = await rescheduleBooking(
      callCtx,
      {
        reference: booked.appointment.reference,
        callerPhone: "5125550101",
        date: "2026-01-12",
        time: "14:00",
      },
      CHICAGO_BEFORE_JAN12,
    );
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.appointment.startsAt.toISOString()).toBe(
      zonedDateTime("America/Chicago", "2026-01-12", "14:00")?.toISOString(),
    );

    const afterMove = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(afterMove.ok).toBe(true);
    if (!afterMove.ok) return;
    expect(afterMove.slots).toContain("10:00");
    expect(afterMove.slots).not.toContain("14:00");

    const cancelled = await cancelBooking(callCtx, {
      reference: booked.appointment.reference,
      callerPhone: "5125550101",
    });
    expect(cancelled.ok).toBe(true);
    const open = await getAvailability(
      ctx,
      { serviceSlug: "oil-change", date: "2026-01-12" },
      CHICAGO_BEFORE_JAN12,
    );
    expect(open.ok).toBe(true);
    if (!open.ok) return;
    expect(open.slots).toContain("14:00");
  });
});

describe("O5 tenant isolation", () => {
  it("cannot read or modify another business's records by id", async () => {
    const a = await shop({ slug: "shop-a" });
    const b = await shop({ slug: "shop-b" });
    const booked = await book(a.ctx, { time: "10:00" });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;

    const leaked = await getAppointment(b.ctx, booked.appointment.id);
    expect(leaked).toBeNull();

    const call = await createCall(a.ctx);
    const leakedCall = await getCall(b.ctx, call!.id);
    expect(leakedCall).toBeNull();

    const cancel = await cancelBooking(b.ctx, {
      appointmentId: booked.appointment.id,
    });
    expect(cancel.ok).toBe(false);

    const dash = await getStaffDashboard(b.ctx);
    expect(dash?.appointments.map((row) => row.id)).not.toContain(
      booked.appointment.id,
    );

    const stillThere = await getAppointment(a.ctx, booked.appointment.id);
    expect(stillThere?.status).toBe("CONFIRMED");
  });
});
