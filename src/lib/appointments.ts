import { prisma } from "@/lib/prisma";
import { DEFAULT_DEALERSHIP_SLUG } from "@/lib/dealership";
import { seedIfEmpty } from "@/lib/seed-dealership";

const SLOT_INTERVAL_MINUTES = 30;
const DAY_START = "08:00";
const DAY_END_WEEKDAY = "18:00";
const DAY_END_SATURDAY = "13:00";

function parseTimeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total: number) {
  const hours = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const minutes = (total % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function atLocalMinutes(date: Date, minutes: number) {
  const next = new Date(date);
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return next;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

function makeConfirmationCode() {
  const token = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ACM-${token}`;
}

export async function listActiveServices(dealershipSlug = DEFAULT_DEALERSHIP_SLUG) {
  await seedIfEmpty();
  const dealership = await prisma.dealership.findUnique({
    where: { slug: dealershipSlug },
    select: { id: true },
  });
  if (!dealership) return [];

  return prisma.serviceType.findMany({
    where: { dealershipId: dealership.id, active: true },
    orderBy: { sortOrder: "asc" },
  });
}

export async function getServiceBySlug(
  serviceSlug: string,
  dealershipSlug = DEFAULT_DEALERSHIP_SLUG,
) {
  await seedIfEmpty();
  return prisma.serviceType.findFirst({
    where: {
      slug: serviceSlug,
      active: true,
      dealership: { slug: dealershipSlug },
    },
    include: {
      dealership: {
        select: {
          id: true,
          name: true,
          phone: true,
          timezone: true,
        },
      },
    },
  });
}

export async function getAvailableSlots(params: {
  serviceSlug: string;
  date: string;
  dealershipSlug?: string;
}) {
  const service = await getServiceBySlug(
    params.serviceSlug,
    params.dealershipSlug ?? DEFAULT_DEALERSHIP_SLUG,
  );
  if (!service) {
    return { ok: false as const, error: "Unknown or inactive service." };
  }

  const day = new Date(`${params.date}T12:00:00`);
  if (Number.isNaN(day.getTime())) {
    return { ok: false as const, error: "Date must be YYYY-MM-DD." };
  }

  const opening = await prisma.openingHour.findUnique({
    where: {
      dealershipId_dayOfWeek: {
        dealershipId: service.dealershipId,
        dayOfWeek: day.getDay(),
      },
    },
  });

  if (!opening || opening.closed || !opening.openTime || !opening.closeTime) {
    return {
      ok: true as const,
      service,
      date: params.date,
      slots: [] as string[],
      message: "The workshop is closed on that day.",
    };
  }

  const openMinutes = parseTimeToMinutes(opening.openTime);
  const closeMinutes = parseTimeToMinutes(opening.closeTime);
  const dayStart = atLocalMinutes(day, 0);
  const dayEnd = atLocalMinutes(day, 24 * 60);

  const existing = await prisma.appointment.findMany({
    where: {
      dealershipId: service.dealershipId,
      status: { in: ["PENDING", "CONFIRMED"] },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
    },
    select: { startsAt: true, endsAt: true },
  });

  const slots: string[] = [];
  for (
    let start = openMinutes;
    start + service.durationMinutes <= closeMinutes;
    start += SLOT_INTERVAL_MINUTES
  ) {
    const startsAt = atLocalMinutes(day, start);
    const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
    const taken = existing.some((appointment) =>
      overlaps(startsAt, endsAt, appointment.startsAt, appointment.endsAt),
    );
    if (!taken) slots.push(minutesToTime(start));
  }

  return {
    ok: true as const,
    service,
    date: params.date,
    slots,
    openTime: opening.openTime ?? DAY_START,
    closeTime:
      opening.closeTime ??
      (day.getDay() === 6 ? DAY_END_SATURDAY : DAY_END_WEEKDAY),
  };
}

export async function createAppointment(params: {
  customerName: string;
  customerPhone?: string;
  registration: string;
  serviceSlug: string;
  date: string;
  time: string;
  notes?: string;
  callId?: string;
  dealershipSlug?: string;
}) {
  const availability = await getAvailableSlots({
    serviceSlug: params.serviceSlug,
    date: params.date,
    dealershipSlug: params.dealershipSlug,
  });

  if (!availability.ok) {
    return availability;
  }

  if (!availability.slots.includes(params.time)) {
    return {
      ok: false as const,
      error: `That time is not available. Open slots: ${availability.slots.join(", ") || "none"}.`,
    };
  }

  const service = availability.service;
  const startsAt = new Date(`${params.date}T${params.time}:00`);
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
  const registration = params.registration.trim().toUpperCase().replace(/\s+/g, " ");

  const appointment = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        dealershipId: service.dealershipId,
        fullName: params.customerName.trim(),
        phone: params.customerPhone?.trim() || null,
      },
    });

    const vehicle = await tx.vehicle.upsert({
      where: {
        dealershipId_registration: {
          dealershipId: service.dealershipId,
          registration,
        },
      },
      update: { customerId: customer.id },
      create: {
        dealershipId: service.dealershipId,
        customerId: customer.id,
        registration,
      },
    });

    return tx.appointment.create({
      data: {
        dealershipId: service.dealershipId,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceTypeId: service.id,
        callId: params.callId,
        startsAt,
        endsAt,
        status: "CONFIRMED",
        confirmationCode: makeConfirmationCode(),
        notes: params.notes,
        source: "WEB",
      },
      include: {
        serviceType: true,
        customer: true,
        vehicle: true,
      },
    });
  });

  return { ok: true as const, appointment };
}
