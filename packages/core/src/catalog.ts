import { prisma } from "@ello/db";
import { auditActorType, businessWhere, tenantWhere, type TenantContext } from "./tenancy";
import { canEditBusiness } from "./roles";
import { isUsTimeZone, SLOT_INTERVALS } from "./time";
import { parseUsE164 } from "./phone";
import {
  currentAgentConfig,
  DEFAULT_DISCLOSURE,
  formatPriceFromCents,
} from "./business";

export const SERVICE_KINDS = ["BOOKABLE", "INFO"] as const;
export const PRICE_KINDS = ["FIXED", "FROM", "AFTER_INSPECTION"] as const;

export type ServiceKindName = (typeof SERVICE_KINDS)[number];
export type PriceKindName = (typeof PRICE_KINDS)[number];

export type SetupStepId = "location" | "hours" | "offerings" | "booking";

export type SetupStep = {
  id: SetupStepId;
  label: string;
  href: string;
  done: boolean;
};

export type SetupStatus = {
  complete: boolean;
  steps: SetupStep[];
  missing: SetupStep[];
};

export type OfferingInput = {
  id?: string;
  name: string;
  description: string;
  kind: string;
  priceKind: string;
  priceDollars?: string;
  durationMinutes?: string | number | null;
  active?: boolean;
};

export type BusinessProfileInput = {
  name: string;
  timezone: string;
  phone: string;
  email?: string;
  about?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  region?: string;
  postalCode: string;
};

export type HoursDayInput = {
  dayOfWeek: number;
  closed: boolean;
  openTime?: string | null;
  closeTime?: string | null;
};

export type BookingSettingsInput = {
  slotIntervalMinutes: number;
  leadTimeMinutes: number;
  maxDaysAhead: number;
  concurrentCapacity: number;
};

export type AgentGuideInput = {
  greeting: string;
  disclosureEnabled: boolean;
  knowledge: string;
};

const GREETING_MAX = 300;
const KNOWLEDGE_MAX = 20_000;

const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

function assertEditor(ctx: TenantContext) {
  if (!canEditBusiness(ctx.role)) {
    throw new Error("Only an owner or admin can change business settings.");
  }
}

function slugifyOffering(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "item";
}

export function parsePriceDollars(value: string | undefined) {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("Price must be a dollar amount, such as 12 or 12.50.");
  }
  return Math.round(Number(raw) * 100);
}

export function formatOfferingPrice(
  priceKind: string,
  priceCents: number | null | undefined,
  currency = "USD",
) {
  if (priceKind === "AFTER_INSPECTION") return "Price after inspection";
  const amount = formatPriceFromCents(priceCents, currency);
  if (!amount) return "Price after inspection";
  if (priceKind === "FROM") return `from ${amount}`;
  return amount;
}

export function offeringPriceLabel(kind: string) {
  if (kind === "INFO") return "Information only";
  return "Bookable";
}

function normalizeOffering(input: OfferingInput) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error("Offering name must be 2–80 characters.");
  }
  if (description.length < 2 || description.length > 500) {
    throw new Error("Description must be 2–500 characters.");
  }
  if (!SERVICE_KINDS.includes(input.kind as ServiceKindName)) {
    throw new Error("Choose bookable or information only.");
  }
  if (!PRICE_KINDS.includes(input.priceKind as PriceKindName)) {
    throw new Error("Choose a fixed price, a starting price, or price after inspection.");
  }

  const kind = input.kind as ServiceKindName;
  const priceKind = input.priceKind as PriceKindName;
  let durationMinutes: number | null = null;
  if (kind === "BOOKABLE") {
    const duration = Number(input.durationMinutes);
    if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
      throw new Error("Bookable offerings need a duration from 5 to 480 minutes.");
    }
    durationMinutes = duration;
  }

  let priceCents: number | null = null;
  if (priceKind === "AFTER_INSPECTION") {
    priceCents = null;
  } else {
    priceCents = parsePriceDollars(input.priceDollars);
    if (priceCents == null) {
      throw new Error("Enter a price for a fixed or starting price.");
    }
  }

  return {
    name,
    description,
    kind,
    priceKind,
    priceCents,
    durationMinutes,
    active: input.active !== false,
  };
}

async function uniqueOfferingSlug(businessId: string, name: string, excludeId?: string) {
  const base = slugifyOffering(name);
  for (let index = 0; index < 50; index += 1) {
    const slug = index === 0 ? base : `${base}-${index + 1}`;
    const existing = await prisma.service.findFirst({
      where: {
        businessId,
        slug,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!existing) return slug;
  }
  throw new Error("Could not create a unique offering name.");
}

async function writeAudit(
  ctx: TenantContext,
  action: string,
  targetType: string,
  targetId: string,
  after: unknown,
) {
  await prisma.auditLog.create({
    data: {
      businessId: ctx.businessId,
      actorType: auditActorType(ctx),
      actorId: ctx.userId ?? null,
      action,
      targetType,
      targetId,
      after: after as object,
    },
  });
}

async function touchRetell(businessId: string) {
  await prisma.business.update({
    where: { id: businessId },
    data: { retellSyncHash: null },
  });
}

export function setupStatusFor(business: {
  addressLine1: string;
  city: string;
  postalCode: string;
  hoursConfirmedAt: Date | null;
  bookingSettingsConfirmedAt: Date | null;
  services: Array<{ active: boolean; kind: string }>;
}): SetupStatus {
  const active = business.services.filter((service) => service.active);
  const hasBookable = active.some((service) => service.kind === "BOOKABLE");
  const steps: SetupStep[] = [
    {
      id: "location",
      label: "Business location",
      href: "/dashboard/settings#location",
      done: Boolean(
        business.addressLine1.trim() &&
          business.city.trim() &&
          business.postalCode.trim(),
      ),
    },
    {
      id: "hours",
      label: "Opening hours",
      href: "/dashboard/settings#hours",
      done: Boolean(business.hoursConfirmedAt),
    },
    {
      id: "offerings",
      label: "Offerings and prices",
      href: "/dashboard/settings#offerings",
      done: active.length > 0,
    },
  ];
  if (hasBookable) {
    steps.push({
      id: "booking",
      label: "Booking settings",
      href: "/dashboard/settings#booking",
      done: Boolean(business.bookingSettingsConfirmedAt),
    });
  }
  const missing = steps.filter((step) => !step.done);
  return { complete: missing.length === 0, steps, missing };
}

export async function getSetupStatus(ctx: TenantContext) {
  const business = await prisma.business.findFirst({
    where: businessWhere(ctx),
    include: { services: { select: { active: true, kind: true } } },
  });
  if (!business) return null;
  return setupStatusFor(business);
}

export async function listOfferingsForTenant(ctx: TenantContext) {
  return prisma.service.findMany({
    where: tenantWhere(ctx),
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export function splitOfferingsForMenu<T extends { kind: string }>(
  offerings: T[],
  menuEnabled: boolean,
) {
  if (!menuEnabled) {
    return { offerings, menu: [] as T[] };
  }
  return {
    offerings: offerings.filter((item) => item.kind === "BOOKABLE"),
    menu: offerings.filter((item) => item.kind === "INFO"),
  };
}

export async function setMenuEnabled(ctx: TenantContext, enabled: boolean) {
  assertEditor(ctx);
  const business = await prisma.business.update({
    where: { id: ctx.businessId },
    data: { menuEnabled: enabled, retellSyncHash: null },
  });
  await writeAudit(ctx, "business.menu.update", "Business", business.id, {
    menuEnabled: business.menuEnabled,
  });
  return business;
}

export async function updateBusinessProfile(
  ctx: TenantContext,
  input: BusinessProfileInput,
) {
  assertEditor(ctx);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error("Business name must be 2–80 characters.");
  }
  if (!isUsTimeZone(input.timezone)) {
    throw new Error("Timezone must be a US IANA zone.");
  }
  const phone = parseUsE164(input.phone);
  if (!phone.ok) throw new Error(phone.error);
  const addressLine1 = input.addressLine1.trim();
  const city = input.city.trim();
  const postalCode = input.postalCode.trim();
  if (!addressLine1 || !city || !postalCode) {
    throw new Error("Street, city, and ZIP are required.");
  }

  const business = await prisma.business.update({
    where: { id: ctx.businessId },
    data: {
      name,
      timezone: input.timezone,
      phone: phone.e164,
      email: input.email?.trim() || null,
      about: input.about?.trim() || null,
      addressLine1,
      addressLine2: input.addressLine2?.trim() || null,
      city,
      region: input.region?.trim() || null,
      postalCode,
      retellSyncHash: null,
    },
  });
  await writeAudit(ctx, "business.profile.update", "Business", business.id, {
    name: business.name,
    city: business.city,
  });
  return business;
}

export async function saveOpeningHours(ctx: TenantContext, days: HoursDayInput[]) {
  assertEditor(ctx);
  if (days.length !== 7) {
    throw new Error("Save hours for every day of the week.");
  }
  const seen = new Set<number>();
  for (const day of days) {
    if (!Number.isInteger(day.dayOfWeek) || day.dayOfWeek < 0 || day.dayOfWeek > 6) {
      throw new Error("Each hours row needs a day of the week.");
    }
    if (seen.has(day.dayOfWeek)) {
      throw new Error("Each day can appear only once.");
    }
    seen.add(day.dayOfWeek);
    if (!day.closed) {
      if (!day.openTime || !day.closeTime || !HH_MM.test(day.openTime) || !HH_MM.test(day.closeTime)) {
        throw new Error("Open days need open and close times.");
      }
      if (day.openTime >= day.closeTime) {
        throw new Error("Close time must be after open time.");
      }
    }
  }

  await prisma.$transaction(
    days.map((day) =>
      prisma.openingHour.upsert({
        where: {
          businessId_dayOfWeek: {
            businessId: ctx.businessId,
            dayOfWeek: day.dayOfWeek,
          },
        },
        update: {
          closed: day.closed,
          openTime: day.closed ? null : day.openTime ?? null,
          closeTime: day.closed ? null : day.closeTime ?? null,
        },
        create: {
          businessId: ctx.businessId,
          dayOfWeek: day.dayOfWeek,
          closed: day.closed,
          openTime: day.closed ? null : day.openTime ?? null,
          closeTime: day.closed ? null : day.closeTime ?? null,
        },
      }),
    ),
  );
  await prisma.business.update({
    where: { id: ctx.businessId },
    data: { hoursConfirmedAt: new Date(), retellSyncHash: null },
  });
  await writeAudit(ctx, "business.hours.update", "Business", ctx.businessId, {
    days: days.length,
  });
}

export async function saveOffering(ctx: TenantContext, input: OfferingInput) {
  assertEditor(ctx);
  const data = normalizeOffering(input);

  if (input.id) {
    const existing = await prisma.service.findFirst({
      where: { ...tenantWhere(ctx), id: input.id },
    });
    if (!existing) throw new Error("Offering not found.");
    const slug =
      existing.name === data.name
        ? existing.slug
        : await uniqueOfferingSlug(ctx.businessId, data.name, existing.id);
    const updated = await prisma.service.update({
      where: { id: existing.id },
      data: { ...data, slug },
    });
    await touchRetell(ctx.businessId);
    await writeAudit(ctx, "business.offering.update", "Service", updated.id, {
      name: updated.name,
      kind: updated.kind,
    });
    return updated;
  }

  const count = await prisma.service.count({ where: tenantWhere(ctx) });
  const created = await prisma.service.create({
    data: {
      businessId: ctx.businessId,
      slug: await uniqueOfferingSlug(ctx.businessId, data.name),
      sortOrder: count + 1,
      ...data,
    },
  });
  await touchRetell(ctx.businessId);
  await writeAudit(ctx, "business.offering.create", "Service", created.id, {
    name: created.name,
    kind: created.kind,
  });
  return created;
}

export async function setOfferingActive(
  ctx: TenantContext,
  offeringId: string,
  active: boolean,
) {
  assertEditor(ctx);
  const existing = await prisma.service.findFirst({
    where: { ...tenantWhere(ctx), id: offeringId },
  });
  if (!existing) throw new Error("Offering not found.");
  const updated = await prisma.service.update({
    where: { id: existing.id },
    data: { active },
  });
  await touchRetell(ctx.businessId);
  await writeAudit(ctx, "business.offering.active", "Service", updated.id, {
    active,
  });
  return updated;
}

export async function saveAgentGuide(ctx: TenantContext, input: AgentGuideInput) {
  assertEditor(ctx);
  const greeting = input.greeting.trim();
  if (greeting.length < 8 || greeting.length > GREETING_MAX) {
    throw new Error("Greeting must be 8–300 characters.");
  }
  if (/\bello\b/i.test(greeting)) {
    throw new Error("Greeting cannot include a personal agent name.");
  }
  const knowledge = input.knowledge.trim();
  if (knowledge.length > KNOWLEDGE_MAX) {
    throw new Error("General guide must be 20,000 characters or fewer.");
  }

  const business = await prisma.business.findFirst({
    where: businessWhere(ctx),
    include: { agentConfigs: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!business) throw new Error("Business not found.");
  const agent = currentAgentConfig(business);
  if (!agent) throw new Error("Agent config missing.");

  const updated = await prisma.agentConfig.update({
    where: { id: agent.id },
    data: {
      greeting,
      disclosure: input.disclosureEnabled ? DEFAULT_DISCLOSURE : null,
      knowledge: knowledge || null,
    },
  });
  await touchRetell(ctx.businessId);
  await writeAudit(ctx, "business.agent.update", "AgentConfig", updated.id, {
    greeting: updated.greeting,
    disclosureEnabled: Boolean(updated.disclosure),
    knowledgeLength: updated.knowledge?.length ?? 0,
  });
  return updated;
}

export async function saveBookingSettings(
  ctx: TenantContext,
  input: BookingSettingsInput,
) {
  assertEditor(ctx);
  if (!(SLOT_INTERVALS as readonly number[]).includes(input.slotIntervalMinutes)) {
    throw new Error("Slot interval must be 10, 15, 20, 30, or 60 minutes.");
  }
  if (input.leadTimeMinutes < 0 || input.leadTimeMinutes > 7 * 24 * 60) {
    throw new Error("Lead time is out of range.");
  }
  if (input.maxDaysAhead < 1 || input.maxDaysAhead > 365) {
    throw new Error("Booking horizon must be between 1 and 365 days.");
  }
  if (input.concurrentCapacity < 1 || input.concurrentCapacity > 50) {
    throw new Error("Capacity must be between 1 and 50.");
  }

  const business = await prisma.business.update({
    where: { id: ctx.businessId },
    data: {
      slotIntervalMinutes: input.slotIntervalMinutes,
      leadTimeMinutes: input.leadTimeMinutes,
      maxDaysAhead: input.maxDaysAhead,
      concurrentCapacity: input.concurrentCapacity,
      bookingSettingsConfirmedAt: new Date(),
      retellSyncHash: null,
    },
  });
  await writeAudit(ctx, "business.booking.update", "Business", business.id, {
    slotIntervalMinutes: business.slotIntervalMinutes,
  });
  return business;
}
