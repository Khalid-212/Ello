import { prisma } from "./client";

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
    priceFromPence: 8900,
    sortOrder: 1,
  },
  {
    slug: "general-service",
    name: "General vehicle servicing",
    description:
      "Interim or full service depending on mileage and manufacturer schedule. Includes inspection report.",
    durationMinutes: 150,
    priceFromPence: 17900,
    sortOrder: 2,
  },
  {
    slug: "brake-inspection",
    name: "Brake inspection",
    description:
      "Pads, discs and fluid check. We will call before any extra work if parts are needed.",
    durationMinutes: 60,
    priceFromPence: 4900,
    sortOrder: 3,
  },
  {
    slug: "tyre-replacement",
    name: "Tyre replacement",
    description:
      "Supply and fit common sizes. Price depends on tyre brand and size — we confirm before fitting.",
    durationMinutes: 60,
    priceFromPence: 7500,
    sortOrder: 4,
  },
  {
    slug: "diagnostics",
    name: "Vehicle diagnostics",
    description:
      "Plug-in diagnostics for warning lights and running faults. Fixed diagnostic fee, then quote for repair.",
    durationMinutes: 75,
    priceFromPence: 6900,
    sortOrder: 5,
  },
] as const;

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
  const existing = await prisma.dealership.count();
  if (existing > 0) return "skipped";

  try {
    await insertDemoDealership();
  } catch (error) {
    const raced = await prisma.dealership.count();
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

async function insertDemoDealership() {
  const summary = await prisma.$transaction(async (tx) => {
    const dealership = await tx.dealership.create({
      data: {
        slug: "autocare-motors",
        name: "AutoCare Motors",
        tradingName: "AutoCare Motors Service Centre",
        phone: "0161 555 0142",
        email: "service@autocaremotor.example",
        addressLine1: "42 Trafford Way",
        city: "Manchester",
        postcode: "M17 1AB",
        timezone: "Europe/London",
        about:
          "Independent UK dealership service desk. We handle bookings, visit questions, and transfers to advisors.",
        openingHours: {
          create: WEEKDAYS.map((day) => ({ ...day })),
        },
        serviceTypes: {
          create: SERVICES.map((service) => ({ ...service })),
        },
        transferTargets: {
          create: [
            {
              name: "Service reception",
              role: "Front desk",
              extension: "100",
              phone: "0161 555 0142",
            },
            {
              name: "Workshop controller",
              role: "Workshop",
              extension: "120",
            },
            {
              name: "Parts desk",
              role: "Parts",
              extension: "130",
            },
          ],
        },
      },
      include: {
        serviceTypes: true,
      },
    });

    const customer = await tx.customer.create({
      data: {
        dealershipId: dealership.id,
        fullName: "Sam Okonkwo",
        phone: "07700 900123",
        email: "sam@example.com",
        vehicles: {
          create: {
            dealershipId: dealership.id,
            registration: "AB12 CDE",
            make: "Ford",
            model: "Focus",
            year: 2019,
          },
        },
      },
      include: { vehicles: true },
    });

    const oilChange = dealership.serviceTypes.find((service) => service.slug === "oil-change");
    if (!oilChange) throw new Error("Missing oil-change service");

    const startsAt = new Date();
    startsAt.setUTCDate(startsAt.getUTCDate() + 2);
    startsAt.setUTCHours(9, 30, 0, 0);
    const endsAt = new Date(startsAt.getTime() + oilChange.durationMinutes * 60_000);

    await tx.appointment.create({
      data: {
        dealershipId: dealership.id,
        customerId: customer.id,
        vehicleId: customer.vehicles[0].id,
        serviceTypeId: oilChange.id,
        startsAt,
        endsAt,
        status: "CONFIRMED",
        confirmationCode: "ACM-DEMO01",
        notes: "Seed demo booking",
        source: "STAFF",
      },
    });

    return {
      name: dealership.name,
      services: dealership.serviceTypes.length,
      customer: `${customer.fullName} / ${customer.vehicles[0].registration}`,
    };
  });

  console.log(`Seeded ${summary.name}`);
  console.log(`Services: ${summary.services}`);
  console.log(`Sample customer: ${summary.customer}`);
}
