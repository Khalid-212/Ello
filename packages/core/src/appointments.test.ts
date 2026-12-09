import { prisma, resetSeedCache, seedIfEmpty } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  createAppointment,
  getAvailableSlots,
} from "./appointments";
import { formatOpeningHours, formatPriceFromPence } from "./dealership";

async function resetDatabase() {
  resetSeedCache();
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "CallTurn",
      "Appointment",
      "Call",
      "Vehicle",
      "Customer",
      "ServiceType",
      "OpeningHour",
      "TransferTarget",
      "Dealership"
    RESTART IDENTITY CASCADE
  `);
  await seedIfEmpty();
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

describe("slot generation", () => {
  it("returns weekday 30-minute oil-change slots from 08:00 through 17:00", async () => {
    // 2028-01-03 is a Monday in UTC.
    const result = await getAvailableSlots({
      serviceSlug: "oil-change",
      date: "2028-01-03",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.slots[0]).toBe("08:00");
    expect(result.slots.at(-1)).toBe("17:00");
    expect(result.slots).toHaveLength(19);
    expect(result.slots).toContain("10:00");
    expect(result.slots).not.toContain("17:30");
  });

  it("returns no slots on Sunday when the workshop is closed", async () => {
    const result = await getAvailableSlots({
      serviceSlug: "oil-change",
      date: "2028-01-02",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([]);
    expect(result.message).toMatch(/closed/i);
  });

  it("ends Saturday oil-change slots at 12:00", async () => {
    const result = await getAvailableSlots({
      serviceSlug: "oil-change",
      date: "2028-01-08",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots[0]).toBe("08:30");
    expect(result.slots.at(-1)).toBe("12:00");
  });

  it("rejects an unknown service", async () => {
    const result = await getAvailableSlots({
      serviceSlug: "not-a-service",
      date: "2028-01-03",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a malformed date", async () => {
    const result = await getAvailableSlots({
      serviceSlug: "oil-change",
      date: "03-01-2028",
    });
    expect(result.ok).toBe(false);
  });
});

describe("overlap", () => {
  it("hides slots that overlap a confirmed booking", async () => {
    const booked = await createAppointment({
      customerName: "Test Caller",
      customerPhone: "07700900000",
      registration: "AA11 AAA",
      serviceSlug: "oil-change",
      date: "2028-01-03",
      time: "10:00",
    });
    expect(booked.ok).toBe(true);

    const result = await getAvailableSlots({
      serviceSlug: "oil-change",
      date: "2028-01-03",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // 45-minute job at 10:00 occupies 10:00–10:45, so nearby 30-minute grid
    // starts that overlap are removed.
    expect(result.slots).not.toContain("09:30");
    expect(result.slots).not.toContain("10:00");
    expect(result.slots).not.toContain("10:30");
    expect(result.slots).toContain("09:00");
    expect(result.slots).toContain("11:00");
  });
});

describe("booking creation", () => {
  it("creates a confirmed WEB booking with an ACM- code", async () => {
    const result = await createAppointment({
      customerName: "  Jane Rider  ",
      customerPhone: "07700900111",
      registration: "ab12 cde",
      serviceSlug: "oil-change",
      date: "2028-01-03",
      time: "11:00",
      notes: "characterisation",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.appointment.status).toBe("CONFIRMED");
    expect(result.appointment.source).toBe("WEB");
    expect(result.appointment.confirmationCode).toMatch(/^ACM-[A-Z0-9]+$/);
    expect(result.appointment.customer.fullName).toBe("Jane Rider");
    expect(result.appointment.vehicle.registration).toBe("AB12 CDE");
    expect(result.appointment.startsAt.toISOString()).toBe(
      "2028-01-03T11:00:00.000Z",
    );
  });

  it("rejects a time that is not an open slot", async () => {
    const first = await createAppointment({
      customerName: "First",
      registration: "BB22 BBB",
      serviceSlug: "oil-change",
      date: "2028-01-03",
      time: "11:00",
    });
    expect(first.ok).toBe(true);

    const second = await createAppointment({
      customerName: "Second",
      registration: "CC33 CCC",
      serviceSlug: "oil-change",
      date: "2028-01-03",
      time: "11:00",
    });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toMatch(/not available/i);
  });
});

describe("dealership formatting", () => {
  it("formats pence as GBP without fractional digits", () => {
    expect(formatPriceFromPence(8900)).toBe("£89");
    expect(formatPriceFromPence(null)).toBeNull();
  });

  it("formats opening hours in Sunday-first order", () => {
    const lines = formatOpeningHours([
      { dayOfWeek: 1, openTime: "08:00", closeTime: "18:00", closed: false },
      { dayOfWeek: 0, openTime: null, closeTime: null, closed: true },
    ]);
    expect(lines[0]).toBe("Sunday: closed");
    expect(lines[1]).toBe("Monday: 08:00–18:00");
  });
});
