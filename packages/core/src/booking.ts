import { prisma } from "@ello/db";
import type { Prisma } from "@ello/db";
import {
  auditActorType,
  callActor,
  tenantWhere,
  type TenantContext,
} from "./tenancy";
import { toFieldDefs, validateFieldValues, type BookingFieldDef } from "./fields";
import { parseUsE164 } from "./phone";
import { isSpeakableReference, makeSpeakableReference } from "./reference";
import {
  addDaysIso,
  calendarDateInZone,
  isIsoDate,
  minutesToTime,
  overlaps,
  parseTimeToMinutes,
  systemClock,
  weekdayFromIsoDate,
  zonedDateTime,
  type Clock,
} from "./time";

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "BLOCKED"] as const;
const BOOKABLE_STATUSES = ["PENDING", "CONFIRMED"] as const;

export type BookingErrorCode =
  | "UNKNOWN_SERVICE"
  | "INVALID_DATE"
  | "INVALID_TIME"
  | "CLOSED"
  | "OUTSIDE_WINDOW"
  | "SLOT_TAKEN"
  | "INVALID_FIELDS"
  | "INVALID_PHONE"
  | "INVALID_NAME"
  | "NOT_FOUND"
  | "PHONE_MISMATCH"
  | "NOT_ACTIVE"
  | "NOT_BOOKABLE";

export type BookingFailure = {
  ok: false;
  code: BookingErrorCode;
  error: string;
  fields?: Record<string, string>;
  slots?: string[];
  nextDates?: string[];
};

export type AvailabilityOk = {
  ok: true;
  date: string;
  timezone: string;
  slots: string[];
  openTime?: string;
  closeTime?: string;
  message?: string;
  nextDates?: string[];
  service: {
    id: string;
    slug: string;
    name: string;
    durationMinutes: number;
  };
};

export type CreateBookingInput = {
  customerName: string;
  customerPhone: string;
  serviceSlug: string;
  date: string;
  time: string;
  fieldValues?: Record<string, unknown>;
  notes?: string;
  callId?: string;
  source?: "PHONE" | "WEB_TEST" | "STAFF";
};

function fail(
  code: BookingErrorCode,
  error: string,
  extra?: Partial<BookingFailure>,
): BookingFailure {
  return { ok: false, code, error, ...extra };
}

function jsonValues(
  values: Record<string, string | number>,
): Prisma.InputJsonValue {
  return values;
}

async function loadBusiness(ctx: TenantContext) {
  return prisma.business.findFirst({
    where: { id: ctx.businessId },
    include: {
      openingHours: true,
      closures: true,
      fieldDefs: { orderBy: { sortOrder: "asc" } },
    },
  });
}

async function loadService(ctx: TenantContext, slug: string) {
  return prisma.service.findFirst({
    where: { ...tenantWhere(ctx), slug, active: true },
  });
}

function bookableDuration(service: {
  kind: string;
  durationMinutes: number | null;
}) {
  if (service.kind !== "BOOKABLE" || service.durationMinutes == null) {
    return null;
  }
  return service.durationMinutes;
}

function closureIsoDates(
  closures: Array<{ date: Date }>,
) {
  return new Set(
    closures.map((row) => {
      const iso = row.date.toISOString().slice(0, 10);
      return iso;
    }),
  );
}

function openingFor(
  hours: Array<{
    dayOfWeek: number;
    openTime: string | null;
    closeTime: string | null;
    closed: boolean;
  }>,
  isoDate: string,
) {
  const dayOfWeek = weekdayFromIsoDate(isoDate);
  return hours.find((row) => row.dayOfWeek === dayOfWeek);
}

async function occupancy(
  ctx: TenantContext,
  rangeStart: Date,
  rangeEnd: Date,
  excludeAppointmentId?: string,
) {
  return prisma.appointment.findMany({
    where: {
      ...tenantWhere(ctx),
      status: { in: [...ACTIVE_STATUSES] },
      startsAt: { lt: rangeEnd },
      endsAt: { gt: rangeStart },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    },
    select: { id: true, startsAt: true, endsAt: true },
  });
}

function slotCapacityTaken(
  existing: Array<{ startsAt: Date; endsAt: Date }>,
  startsAt: Date,
  endsAt: Date,
) {
  return existing.filter((row) =>
    overlaps(startsAt, endsAt, row.startsAt, row.endsAt),
  ).length;
}

async function nextOpenDates(
  ctx: TenantContext,
  params: {
    serviceSlug: string;
    fromDate: string;
    limit: number;
    clock: Clock;
  },
) {
  const dates: string[] = [];
  let cursor = addDaysIso(params.fromDate, 1);
  for (let i = 0; i < 21 && dates.length < params.limit; i += 1) {
    const result = await getAvailability(
      ctx,
      {
        serviceSlug: params.serviceSlug,
        date: cursor,
        includeNextDates: false,
      },
      params.clock,
    );
    if (result.ok && result.slots.length > 0) dates.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return dates;
}

export async function getAvailability(
  ctx: TenantContext,
  params: {
    serviceSlug: string;
    date: string;
    excludeAppointmentId?: string;
    includeNextDates?: boolean;
  },
  clock: Clock = systemClock,
): Promise<AvailabilityOk | BookingFailure> {
  const business = await loadBusiness(ctx);
  if (!business) {
    return fail("NOT_FOUND", "Business not found.");
  }
  const service = await loadService(ctx, params.serviceSlug);
  if (!service) {
    return fail("UNKNOWN_SERVICE", "Unknown or inactive service.");
  }
  const durationMinutes = bookableDuration(service);
  if (durationMinutes == null) {
    return fail(
      "NOT_BOOKABLE",
      "That item is information only and cannot be booked.",
    );
  }
  if (!isIsoDate(params.date)) {
    return fail("INVALID_DATE", "Date must be YYYY-MM-DD.");
  }

  const today = calendarDateInZone(clock.now(), business.timezone);
  const lastDay = addDaysIso(today, business.maxDaysAhead);
  const includeNext = params.includeNextDates !== false;
  if (params.date < today || params.date > lastDay) {
    return fail("OUTSIDE_WINDOW", "That date is outside the booking window.", {
      nextDates: includeNext
        ? await nextOpenDates(ctx, {
            serviceSlug: params.serviceSlug,
            fromDate: today,
            limit: 3,
            clock,
          })
        : undefined,
    });
  }

  const closedDates = closureIsoDates(business.closures);
  if (closedDates.has(params.date)) {
    const nextDates = includeNext
      ? await nextOpenDates(ctx, {
          serviceSlug: params.serviceSlug,
          fromDate: params.date,
          limit: 3,
          clock,
        })
      : undefined;
    return {
      ok: true,
      date: params.date,
      timezone: business.timezone,
      slots: [],
      message: "Closed on that date.",
      nextDates,
      service: {
        id: service.id,
        slug: service.slug,
        name: service.name,
        durationMinutes,
      },
    };
  }

  const opening = openingFor(business.openingHours, params.date);
  if (!opening || opening.closed || !opening.openTime || !opening.closeTime) {
    const nextDates = includeNext
      ? await nextOpenDates(ctx, {
          serviceSlug: params.serviceSlug,
          fromDate: params.date,
          limit: 3,
          clock,
        })
      : undefined;
    return {
      ok: true,
      date: params.date,
      timezone: business.timezone,
      slots: [],
      message: "Closed on that day.",
      nextDates,
      service: {
        id: service.id,
        slug: service.slug,
        name: service.name,
        durationMinutes,
      },
    };
  }

  const openMinutes = parseTimeToMinutes(opening.openTime);
  const closeMinutes = parseTimeToMinutes(opening.closeTime);
  const dayStart = zonedDateTime(business.timezone, params.date, "00:00");
  const dayEndDate = addDaysIso(params.date, 1);
  const dayEnd = zonedDateTime(business.timezone, dayEndDate, "00:00");
  if (!dayStart || !dayEnd) {
    return fail("INVALID_DATE", "Could not interpret that date in the business timezone.");
  }

  const existing = await occupancy(
    ctx,
    dayStart,
    dayEnd,
    params.excludeAppointmentId,
  );

  const earliest = new Date(
    clock.now().getTime() + business.leadTimeMinutes * 60_000,
  );
  const slots: string[] = [];

  for (
    let start = openMinutes;
    start + durationMinutes <= closeMinutes;
    start += business.slotIntervalMinutes
  ) {
    const hhmm = minutesToTime(start);
    const startsAt = zonedDateTime(business.timezone, params.date, hhmm);
    if (!startsAt) continue;
    const endsAt = new Date(
      startsAt.getTime() + durationMinutes * 60_000,
    );
    if (startsAt < earliest) continue;
    const taken = slotCapacityTaken(existing, startsAt, endsAt);
    if (taken >= business.concurrentCapacity) continue;
    slots.push(hhmm);
  }

  const nextDates =
    slots.length === 0 && includeNext
      ? await nextOpenDates(ctx, {
          serviceSlug: params.serviceSlug,
          fromDate: params.date,
          limit: 3,
          clock,
        })
      : undefined;

  return {
    ok: true,
    date: params.date,
    timezone: business.timezone,
    slots,
    openTime: opening.openTime,
    closeTime: opening.closeTime,
    message: slots.length === 0 ? "No remaining times on that day." : undefined,
    nextDates,
    service: {
      id: service.id,
      slug: service.slug,
      name: service.name,
      durationMinutes,
    },
  };
}

async function writeAudit(
  ctx: TenantContext,
  tx: Prisma.TransactionClient,
  entry: {
    action: string;
    targetType: string;
    targetId?: string;
    before?: Prisma.InputJsonValue;
    after?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({
    data: {
      businessId: ctx.businessId,
      actorType: auditActorType(ctx),
      actorId: ctx.userId ?? null,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      before: entry.before,
      after: entry.after,
    },
  });
}

async function uniqueReference(
  tx: Prisma.TransactionClient,
  businessId: string,
) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const reference = makeSpeakableReference();
    const exists = await tx.appointment.findFirst({
      where: { businessId, reference },
      select: { id: true },
    });
    if (!exists) return reference;
  }
  throw new Error("Could not allocate a booking reference.");
}

function validateName(name: string) {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80) {
    return null;
  }
  return trimmed;
}

export async function createBooking(
  ctx: TenantContext,
  input: CreateBookingInput,
  clock: Clock = systemClock,
) {
  const name = validateName(input.customerName);
  if (!name) {
    return fail("INVALID_NAME", "Customer name is required.");
  }
  const phone = parseUsE164(input.customerPhone);
  if (!phone.ok) {
    return fail("INVALID_PHONE", phone.error);
  }

  const business = await loadBusiness(ctx);
  if (!business) return fail("NOT_FOUND", "Business not found.");
  const service = await loadService(ctx, input.serviceSlug);
  if (!service) {
    return fail("UNKNOWN_SERVICE", "Unknown or inactive service.");
  }
  const durationMinutes = bookableDuration(service);
  if (durationMinutes == null) {
    return fail(
      "NOT_BOOKABLE",
      "That item is information only and cannot be booked.",
    );
  }

  const fieldDefs: BookingFieldDef[] = toFieldDefs(business.fieldDefs);
  const fields = validateFieldValues(
    fieldDefs,
    input.fieldValues,
    service.id,
  );
  if (!fields.ok) {
    return fail("INVALID_FIELDS", "Some booking details are missing or invalid.", {
      fields: fields.fields,
    });
  }

  const availability = await getAvailability(
    ctx,
    { serviceSlug: input.serviceSlug, date: input.date },
    clock,
  );
  if (!availability.ok) return availability;
  if (!availability.slots.includes(input.time)) {
    return fail(
      "SLOT_TAKEN",
      `That time is not available. Open slots: ${availability.slots.join(", ") || "none"}.`,
      { slots: availability.slots, nextDates: availability.nextDates },
    );
  }

  const startsAt = zonedDateTime(business.timezone, input.date, input.time);
  if (!startsAt) {
    return fail("INVALID_TIME", "That time is not valid in the business timezone.");
  }
  const endsAt = new Date(
    startsAt.getTime() + durationMinutes * 60_000,
  );

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.businessId}))`;

      const existing = await tx.appointment.findMany({
        where: {
          businessId: ctx.businessId,
          status: { in: [...ACTIVE_STATUSES] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { startsAt: true, endsAt: true },
      });
      const taken = slotCapacityTaken(existing, startsAt, endsAt);
      if (taken >= business.concurrentCapacity) {
        const error = new Error("SLOT_TAKEN");
        error.name = "SlotTakenError";
        throw error;
      }

      const customer = await tx.customer.upsert({
        where: {
          businessId_phoneE164: {
            businessId: ctx.businessId,
            phoneE164: phone.e164,
          },
        },
        update: { fullName: name },
        create: {
          businessId: ctx.businessId,
          fullName: name,
          phoneE164: phone.e164,
        },
      });

      const reference = await uniqueReference(tx, ctx.businessId);
      const created = await tx.appointment.create({
        data: {
          businessId: ctx.businessId,
          customerId: customer.id,
          serviceId: service.id,
          callId: input.callId,
          startsAt,
          endsAt,
          status: "CONFIRMED",
          reference,
          fieldValues: jsonValues(fields.values),
          notes: input.notes?.trim() || null,
          source: input.source ?? (callActor(ctx) ? "PHONE" : "WEB_TEST"),
        },
        include: { customer: true, service: true },
      });

      await writeAudit(ctx, tx, {
        action: "appointment.create",
        targetType: "Appointment",
        targetId: created.id,
        after: {
          reference: created.reference,
          startsAt: created.startsAt.toISOString(),
        },
      });

      return created;
    });

    return { ok: true as const, appointment };
  } catch (error) {
    if (error instanceof Error && error.name === "SlotTakenError") {
      return fail("SLOT_TAKEN", "That time was just taken. Please pick another slot.");
    }
    throw error;
  }
}

async function loadAppointmentForCaller(
  ctx: TenantContext,
  params: { appointmentId?: string; reference?: string; callerPhone?: string },
) {
  if (!params.appointmentId && !params.reference) {
    return fail("NOT_FOUND", "A booking id or reference is required.");
  }

  const appointment = await prisma.appointment.findFirst({
    where: {
      ...tenantWhere(ctx),
      ...(params.appointmentId ? { id: params.appointmentId } : {}),
      ...(params.reference ? { reference: params.reference } : {}),
    },
    include: { customer: true, service: true },
  });
  if (!appointment) {
    return fail("NOT_FOUND", "Booking not found.");
  }

  if (callActor(ctx)) {
    const phone = parseUsE164(params.callerPhone);
    if (!phone.ok) {
      return fail("INVALID_PHONE", phone.error);
    }
    if (phone.e164 !== appointment.customer.phoneE164) {
      return fail(
        "PHONE_MISMATCH",
        "That booking does not match this caller.",
      );
    }
  }

  return { ok: true as const, appointment };
}

export async function cancelBooking(
  ctx: TenantContext,
  params: { appointmentId?: string; reference?: string; callerPhone?: string },
) {
  const loaded = await loadAppointmentForCaller(ctx, params);
  if (!loaded.ok) return loaded;
  if (!BOOKABLE_STATUSES.includes(loaded.appointment.status as (typeof BOOKABLE_STATUSES)[number])) {
    return fail("NOT_ACTIVE", "That booking is not active.");
  }

  const appointment = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.businessId}))`;
    const updated = await tx.appointment.update({
      where: { id: loaded.appointment.id },
      data: { status: "CANCELLED" },
      include: { customer: true, service: true },
    });
    await writeAudit(ctx, tx, {
      action: "appointment.cancel",
      targetType: "Appointment",
      targetId: updated.id,
      before: { status: loaded.appointment.status },
      after: { status: "CANCELLED" },
    });
    return updated;
  });

  return { ok: true as const, appointment };
}

export async function rescheduleBooking(
  ctx: TenantContext,
  params: {
    appointmentId?: string;
    reference?: string;
    callerPhone?: string;
    date: string;
    time: string;
  },
  clock: Clock = systemClock,
) {
  const loaded = await loadAppointmentForCaller(ctx, params);
  if (!loaded.ok) return loaded;
  if (!BOOKABLE_STATUSES.includes(loaded.appointment.status as (typeof BOOKABLE_STATUSES)[number])) {
    return fail("NOT_ACTIVE", "That booking is not active.");
  }
  if (!loaded.appointment.service) {
    return fail("UNKNOWN_SERVICE", "That booking has no service to reschedule.");
  }

  const availability = await getAvailability(
    ctx,
    {
      serviceSlug: loaded.appointment.service.slug,
      date: params.date,
      excludeAppointmentId: loaded.appointment.id,
    },
    clock,
  );
  if (!availability.ok) return availability;
  if (!availability.slots.includes(params.time)) {
    return fail(
      "SLOT_TAKEN",
      `That time is not available. Open slots: ${availability.slots.join(", ") || "none"}.`,
      { slots: availability.slots, nextDates: availability.nextDates },
    );
  }

  const business = await loadBusiness(ctx);
  if (!business) return fail("NOT_FOUND", "Business not found.");
  const startsAt = zonedDateTime(business.timezone, params.date, params.time);
  if (!startsAt) {
    return fail("INVALID_TIME", "That time is not valid in the business timezone.");
  }
  const rescheduleDuration = bookableDuration(loaded.appointment.service);
  if (rescheduleDuration == null) {
    return fail(
      "NOT_BOOKABLE",
      "That item is information only and cannot be booked.",
    );
  }
  const endsAt = new Date(
    startsAt.getTime() + rescheduleDuration * 60_000,
  );

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.businessId}))`;
      const existing = await tx.appointment.findMany({
        where: {
          businessId: ctx.businessId,
          id: { not: loaded.appointment.id },
          status: { in: [...ACTIVE_STATUSES] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { startsAt: true, endsAt: true },
      });
      if (
        slotCapacityTaken(existing, startsAt, endsAt) >=
        business.concurrentCapacity
      ) {
        const error = new Error("SLOT_TAKEN");
        error.name = "SlotTakenError";
        throw error;
      }

      const updated = await tx.appointment.update({
        where: { id: loaded.appointment.id },
        data: { startsAt, endsAt },
        include: { customer: true, service: true },
      });
      await writeAudit(ctx, tx, {
        action: "appointment.reschedule",
        targetType: "Appointment",
        targetId: updated.id,
        before: { startsAt: loaded.appointment.startsAt.toISOString() },
        after: { startsAt: updated.startsAt.toISOString() },
      });
      return updated;
    });

    return { ok: true as const, appointment };
  } catch (error) {
    if (error instanceof Error && error.name === "SlotTakenError") {
      return fail("SLOT_TAKEN", "That time was just taken. Please pick another slot.");
    }
    throw error;
  }
}

export async function getAppointment(
  ctx: TenantContext,
  appointmentId: string,
) {
  return prisma.appointment.findFirst({
    where: { ...tenantWhere(ctx), id: appointmentId },
    include: { customer: true, service: true },
  });
}

export async function findCallerBookings(
  ctx: TenantContext,
  params: { callerPhone: string; includePast?: boolean },
  clock: Clock = systemClock,
) {
  const phone = parseUsE164(params.callerPhone);
  if (!phone.ok) {
    return fail("INVALID_PHONE", phone.error);
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      ...tenantWhere(ctx),
      status: { in: [...BOOKABLE_STATUSES] },
      customer: { phoneE164: phone.e164 },
      ...(params.includePast ? {} : { startsAt: { gte: clock.now() } }),
    },
    include: { service: true, customer: true },
    orderBy: { startsAt: "asc" },
    take: 10,
  });

  return { ok: true as const, appointments };
}

export function isBookingReference(value: string) {
  return isSpeakableReference(value);
}
