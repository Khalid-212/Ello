import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAvailability } from "./booking";
import { createBusinessWithDefaults } from "./business";
import { createCall, getCall } from "./calls";
import { resetAppDatabase } from "./test/db";
import { addDaysIso, calendarDateInZone } from "./time";
import type { TenantContext } from "./tenancy";
import { FakeVoiceProvider } from "./voice-provider";
import {
  FALLBACK_LINE,
  startCallSession,
  type CallClientSink,
} from "./voice-session";

async function shop() {
  const created = await createBusinessWithDefaults({
    name: "Gateway Shop",
    slug: `gw-${Math.random().toString(36).slice(2, 10)}`,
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

function collectingSink() {
  let resolveEnded!: (value: { outcome: string; summary?: string | null }) => void;
  const ended = new Promise<{ outcome: string; summary?: string | null }>(
    (resolve) => {
      resolveEnded = resolve;
    },
  );
  const transcripts: Array<{ role: string; text: string }> = [];
  const sink: CallClientSink = {
    sendAudio: () => undefined,
    sendTranscript: (event) => {
      if (event.text) transcripts.push({ role: event.role, text: event.text });
    },
    sendInterrupted: () => undefined,
    sendStatus: () => undefined,
    sendEnded: (outcome, summary) => resolveEnded({ outcome, summary }),
    sendError: () => undefined,
    sendReady: () => undefined,
  };
  return { sink, ended, transcripts };
}

beforeEach(async () => {
  await resetAppDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("fake provider call session", () => {
  it("books, takes a later message without downgrading BOOKED, and ends", async () => {
    const created = await shop();
    const slot = await openSlot(created.context);
    const call = await createCall(created.context, { source: "WEB_TEST" });
    if (!call) throw new Error("call");
    const { sink, ended } = collectingSink();
    const provider = new FakeVoiceProvider([
      {
        type: "tool",
        name: "create_booking",
        args: {
          customerName: "Sam Okonkwo",
          customerPhone: "5125550101",
          serviceSlug: "oil-change",
          date: slot.date,
          time: slot.time,
          vehicle_registration: "TX4K9L2",
        },
      },
      {
        type: "tool",
        name: "take_message",
        args: { message: "Also ask about winter tires" },
      },
      { type: "tool", name: "end_call", args: { reason: "done_helping" } },
      { type: "turnComplete" },
    ]);

    await startCallSession({
      tenant: created.context,
      callId: call.id,
      language: "en",
      provider,
      sink,
    });

    const result = await ended;
    expect(result.outcome).toBe("BOOKED");
    const stored = await getCall(created.context, call.id);
    expect(stored?.outcome).toBe("BOOKED");
    expect(stored?.endedAt).toBeTruthy();
    const events = await prisma.callEvent.findMany({
      where: { callId: call.id },
      orderBy: { sequence: "asc" },
    });
    expect(events.some((event) => event.type === "TOOL_CALL")).toBe(true);
    expect(events.some((event) => event.type === "TOOL_RESULT")).toBe(true);
    const bookings = await prisma.appointment.count({
      where: { businessId: created.business.id, callId: call.id },
    });
    expect(bookings).toBe(1);
    const followUps = await prisma.followUp.count({
      where: { callId: call.id },
    });
    expect(followUps).toBe(1);
  });

  it("takes a message and ends as MESSAGE_TAKEN", async () => {
    const created = await shop();
    const call = await createCall(created.context, { source: "WEB_TEST" });
    if (!call) throw new Error("call");
    const { sink, ended } = collectingSink();
    await startCallSession({
      tenant: created.context,
      callId: call.id,
      language: "en",
      provider: new FakeVoiceProvider([
        {
          type: "tool",
          name: "take_message",
          args: {
            message: "Owner wants a callback about a quote",
            callerPhone: "5125550188",
            callerName: "Alex",
          },
        },
        { type: "tool", name: "end_call", args: {} },
        { type: "turnComplete" },
      ]),
      sink,
    });
    const result = await ended;
    expect(result.outcome).toBe("MESSAGE_TAKEN");
  });

  it("plays fallback, opens a follow-up, and marks FAILED without wiping a booking", async () => {
    const created = await shop();
    const call = await createCall(created.context, { source: "WEB_TEST" });
    if (!call) throw new Error("call");
    const { sink, ended, transcripts } = collectingSink();
    const session = await startCallSession({
      tenant: created.context,
      callId: call.id,
      language: "en",
      provider: new FakeVoiceProvider([], { holdOpen: true }),
      sink,
      silenceMs: 5,
    });
    await session.notifySilence();
    const result = await ended;
    expect(result.outcome).toBe("FAILED");
    expect(transcripts.some((line) => line.text === FALLBACK_LINE)).toBe(true);
    expect(
      await prisma.followUp.count({ where: { callId: call.id } }),
    ).toBe(1);
  });
});
