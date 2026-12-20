import { TZDate } from "@date-fns/tz";
import { prisma } from "./client";

export const DEFAULT_SEED_SLUG = "riverside-auto";

const WEEKDAYS = [
  { dayOfWeek: 1, openTime: "08:00", closeTime: "18:00", closed: false },
  { dayOfWeek: 2, openTime: "08:00", closeTime: "18:00", closed: false },
  { dayOfWeek: 3, openTime: "08:00", closeTime: "18:00", closed: false },
  { dayOfWeek: 4, openTime: "08:00", closeTime: "18:00", closed: false },
  { dayOfWeek: 5, openTime: "08:00", closeTime: "18:00", closed: false },
  { dayOfWeek: 6, openTime: "08:30", closeTime: "13:00", closed: false },
  { dayOfWeek: 0, openTime: null, closeTime: null, closed: true },
] as const;

const SERVICES = [
  {
    slug: "oil-change",
    name: "Oil change",
    description:
      "Engine oil and filter change. Most cars are in and out within the hour if booked.",
    durationMinutes: 45,
    kind: "BOOKABLE" as const,
    priceKind: "FROM" as const,
    priceCents: 4900,
    sortOrder: 1,
  },
  {
    slug: "general-service",
    name: "General vehicle service",
    description:
      "Interim or full service depending on mileage and manufacturer schedule. Includes inspection report.",
    durationMinutes: 150,
    kind: "BOOKABLE" as const,
    priceKind: "FROM" as const,
    priceCents: 18900,
    sortOrder: 2,
  },
  {
    slug: "brake-inspection",
    name: "Brake inspection",
    description:
      "Pads, rotors and fluid check. We will call before any extra work if parts are needed.",
    durationMinutes: 60,
    kind: "BOOKABLE" as const,
    priceKind: "FROM" as const,
    priceCents: 5900,
    sortOrder: 3,
  },
  {
    slug: "tire-replacement",
    name: "Tire replacement",
    description:
      "Supply and fit common sizes. Price depends on tire brand and size — we confirm before fitting.",
    durationMinutes: 60,
    kind: "BOOKABLE" as const,
    priceKind: "FROM" as const,
    priceCents: 9900,
    sortOrder: 4,
  },
  {
    slug: "diagnostics",
    name: "Vehicle diagnostics",
    description:
      "Plug-in diagnostics for warning lights and running faults. Fixed diagnostic fee, then quote for repair.",
    durationMinutes: 75,
    kind: "BOOKABLE" as const,
    priceKind: "FROM" as const,
    priceCents: 8900,
    sortOrder: 5,
  },
] as const;

const ENABLED_TOOLS = [
  "get_business_info",
  "list_services",
  "check_availability",
  "create_booking",
  "find_my_bookings",
  "reschedule_booking",
  "cancel_booking",
  "take_message",
  "end_call",
];

let pending: Promise<"seeded" | "skipped"> | null = null;

export function resetSeedCache() {
  pending = null;
}

export function seedIfEmpty() {
  if (!pending) {
    pending = seedOnce().catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

async function seedOnce(): Promise<"seeded" | "skipped"> {
  const existing = await prisma.business.count();
  if (existing > 0) return "skipped";

  try {
    await insertDemoBusiness();
  } catch (error) {
    const raced = await prisma.business.count();
    if (raced > 0 && isUniqueConflict(error)) return "skipped";
    throw error;
  }

  return "seeded";
}

function isUniqueConflict(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function nextWeekdayAt(
  timeZone: string,
  hours: number,
  minutes: number,
  minDaysAhead = 2,
) {
  const now = new TZDate(Date.now(), timeZone);
  for (let add = minDaysAhead; add < minDaysAhead + 14; add += 1) {
    const probe = new TZDate(now.getTime() + add * 24 * 60 * 60 * 1000, timeZone);
    const day = probe.getDay();
    if (day === 0) continue;
    const slot = new TZDate(
      probe.getFullYear(),
      probe.getMonth(),
      probe.getDate(),
      hours,
      minutes,
      0,
      0,
      timeZone,
    );
    if (day === 6 && hours * 60 + minutes >= 13 * 60) continue;
    return new Date(slot.getTime());
  }
  throw new Error("Could not pick a demo appointment time.");
}

async function insertDemoBusiness() {
  const timezone = "America/Chicago";
  const summary = await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: {
        slug: DEFAULT_SEED_SLUG,
        name: "Riverside Auto Care",
        tradingName: "Riverside Auto Care",
        timezone,
        currency: "USD",
        status: "LIVE",
        phone: "+15125550142",
        email: "service@riversideauto.example",
        addressLine1: "512 Barton Springs Rd",
        city: "Austin",
        region: "TX",
        postalCode: "78704",
        about:
          "Independent auto shop in Austin. We handle service bookings, hours, and take a message when a person needs to call back.",
        slotIntervalMinutes: 30,
        leadTimeMinutes: 60,
        maxDaysAhead: 30,
        concurrentCapacity: 1,
        hoursConfirmedAt: new Date(),
        bookingSettingsConfirmedAt: new Date(),
        openingHours: {
          create: WEEKDAYS.map((day) => ({ ...day })),
        },
        services: {
          create: SERVICES.map((service) => ({ ...service })),
        },
        fieldDefs: {
          create: [
            {
              key: "vehicle_registration",
              label: "Vehicle registration",
              type: "TEXT",
              required: true,
              sortOrder: 1,
            },
          ],
        },
        agentConfigs: {
          create: {
            version: 1,
            agentName: "Ello",
            voice: "Aoede",
            language: "en",
            greeting:
              "Hi, you've reached Riverside Auto Care. This is Ello, an AI assistant. How can I help you today?",
            disclosure:
              "I'm an AI assistant. I can help with hours, services, and bookings.",
            knowledge:
              "We are at 512 Barton Springs Rd, Austin, TX 78704. Customer parking is in the lot off Barton Springs. We do not do bodywork or windshields.",
            enabledTools: ENABLED_TOOLS,
            aiProvider: "gemini",
          },
        },
        phoneNumbers: {
          create: {
            e164: "+15125550142",
            provider: "fake",
            providerNumberId: "seed-riverside-line",
            status: "ASSIGNED",
          },
        },
      },
      include: { services: true },
    });

    const customer = await tx.customer.create({
      data: {
        businessId: business.id,
        fullName: "Sam Okonkwo",
        phoneE164: "+15125550123",
        email: "sam@example.com",
      },
    });

    const oilChange = business.services.find((service) => service.slug === "oil-change");
    if (!oilChange) throw new Error("Missing oil-change service");

    const startsAt = nextWeekdayAt(timezone, 9, 30);
    const durationMinutes = oilChange.durationMinutes ?? 45;
    const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

    await tx.appointment.create({
      data: {
        businessId: business.id,
        customerId: customer.id,
        serviceId: oilChange.id,
        startsAt,
        endsAt,
        status: "CONFIRMED",
        reference: "K7MP2",
        fieldValues: { vehicle_registration: "TX4K9L2" },
        notes: "Seed demo booking",
        source: "STAFF",
      },
    });

    return {
      name: business.name,
      services: business.services.length,
      customer: `${customer.fullName} / ${customer.phoneE164}`,
    };
  });

  console.log(`Seeded ${summary.name}`);
  console.log(`Services: ${summary.services}`);
  console.log(`Sample customer: ${summary.customer}`);
}
