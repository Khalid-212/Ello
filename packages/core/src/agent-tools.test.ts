import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  buildAgentToolDeclarations,
  executeAgentTool,
  toolDeclarationsForTenant,
} from "./agent-tools";
import { getAvailability } from "./booking";
import { createBusinessWithDefaults } from "./business";
import { createCall, getCall } from "./calls";
import { resetAppDatabase } from "./test/db";
import { addDaysIso, calendarDateInZone } from "./time";
import { withTimeout } from "./timeout";
import type { TenantContext } from "./tenancy";

async function shop() {
  const created = await createBusinessWithDefaults({
    name: "Test Shop",
    slug: `shop-${Math.random().toString(36).slice(2, 10)}`,
    timezone: "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main St",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
    leadTimeMinutes: 0,
    maxDaysAhead: 60,
  });
  await prisma.openingHour.updateMany({
    where: { businessId: created.business.id },
    data: { closed: false, openTime: "08:00", closeTime: "18:00" },
  });
  await prisma.service.create({
    data: {
      businessId: created.business.id,
      slug: "oil-change",
      name: "Oil change",
      description: "Oil and filter",
      durationMinutes: 45,
      kind: "BOOKABLE",
      priceKind: "FROM",
      priceCents: 4900,
      sortOrder: 1,
    },
  });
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
  return created;
}

async function openSlot(ctx: TenantContext) {
  let date = addDaysIso(calendarDateInZone(new Date(), "America/Chicago"), 2);
  for (let i = 0; i < 10; i += 1) {
    const availability = await getAvailability(ctx, {
      serviceSlug: "oil-change",
      date,
    });
    if (availability.ok && availability.slots.length > 0) {
      return { date, time: availability.slots[0] };
    }
    date = addDaysIso(date, 1);
  }
  throw new Error("No open slot in test horizon");
}

beforeEach(async () => {
  await resetAppDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("tool builder", () => {
  it("only exposes enabled tools and includes custom booking fields", async () => {
    const created = await shop();
    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: {
        enabledTools: ["get_business_info", "create_booking", "end_call"],
      },
    });
    const declarations = await toolDeclarationsForTenant(created.context);
    expect(declarations.map((item) => item.name)).toEqual([
      "get_business_info",
      "create_booking",
      "end_call",
      "opt_out",
    ]);
    const create = declarations.find((item) => item.name === "create_booking");
    expect(JSON.stringify(create)).toContain("vehicle_registration");
  });

  it("omits custom fields from the default declaration set", () => {
    expect(buildAgentToolDeclarations([]).map((item) => item.name)).toEqual([
      "get_business_info",
      "list_services",
      "get_service_info",
      "check_availability",
      "create_booking",
      "find_my_bookings",
      "reschedule_booking",
      "cancel_booking",
      "take_message",
      "opt_out",
      "end_call",
    ]);
  });
});

describe("executeAgentTool", () => {
  it("rejects invalid create_booking input", async () => {
    const created = await shop();
    const result = await executeAgentTool(
      "create_booking",
      { customerName: "Sam" },
      { tenant: created.context },
    );
    expect(result).toMatchObject({ ok: false, code: "INVALID_INPUT" });
  });

  it("returns TOOL_DISABLED when the tool is not in AgentConfig", async () => {
    const created = await shop();
    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: { enabledTools: ["get_business_info", "end_call"] },
    });
    const result = await executeAgentTool(
      "take_message",
      { message: "Please call back" },
      { tenant: created.context },
    );
    expect(result).toMatchObject({ ok: false, code: "TOOL_DISABLED" });
  });

  it("creates a follow-up and MESSAGE_TAKEN outcome", async () => {
    const created = await shop();
    const call = await createCall(created.context, { source: "WEB_TEST" });
    if (!call) throw new Error("call");
    const result = await executeAgentTool(
      "take_message",
      {
        message: "Please have a tech call about brakes",
        callerName: "Sam",
        callerPhone: "5125550199",
      },
      { tenant: created.context, callId: call.id },
    );
    expect(result.ok).toBe(true);
    const stored = await getCall(created.context, call.id);
    expect(stored?.outcome).toBe("MESSAGE_TAKEN");
    const followUps = await prisma.followUp.findMany({
      where: { businessId: created.business.id },
    });
    expect(followUps).toHaveLength(1);
    const events = await prisma.callEvent.findMany({
      where: { callId: call.id },
      orderBy: { sequence: "asc" },
    });
    expect(events.map((event) => event.type)).toEqual(["TOOL_CALL", "TOOL_RESULT"]);
  });

  it("does not leak another tenant's bookings", async () => {
    const a = await shop();
    const b = await createBusinessWithDefaults({
      name: "Other Shop",
      slug: `other-${Math.random().toString(36).slice(2, 8)}`,
      timezone: "America/Chicago",
      phone: "+15125550999",
      addressLine1: "9 Other St",
      city: "Austin",
      region: "TX",
      postalCode: "78701",
      leadTimeMinutes: 0,
    });
    const slot = await openSlot(a.context);
    await executeAgentTool(
      "create_booking",
      {
        customerName: "Sam",
        customerPhone: "5125550101",
        serviceSlug: "oil-change",
        date: slot.date,
        time: slot.time,
        vehicle_registration: "TX4K9L2",
      },
      { tenant: a.context },
    );
    const leaked = await executeAgentTool(
      "find_my_bookings",
      { callerPhone: "5125550101" },
      { tenant: b.context },
    );
    expect(leaked).toMatchObject({ ok: true, bookings: [] });
  });
});

describe("tool timeout", () => {
  it("rejects work that exceeds the timeout", async () => {
    await expect(
      withTimeout(
        new Promise((resolve) => {
          setTimeout(resolve, 40);
        }),
        5,
      ),
    ).rejects.toMatchObject({ name: "ToolTimeoutError" });
  });
});
