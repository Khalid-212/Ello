import { prisma, seedIfEmpty } from "@ello/db";
import { businessWhere, tenantWhere, type TenantContext } from "./tenancy";
import { isUsTimeZone, SLOT_INTERVALS } from "./time";

export const DEFAULT_BUSINESS_SLUG = "riverside-auto";

export const DEFAULT_ENABLED_TOOLS = [
  "get_business_info",
  "list_services",
  "check_availability",
  "create_booking",
  "find_my_bookings",
  "reschedule_booking",
  "cancel_booking",
  "take_message",
  "opt_out",
  "end_call",
] as const;

export const DEFAULT_GREETING =
  "Hello, you've reached {business}. How can I help you today?";

/** Optional AI disclosure. Off unless a business sets `AgentConfig.disclosure`. */
export const DEFAULT_DISCLOSURE =
  "I'm an AI assistant for this business.";

const IDENTITY_GREETING = /\bello\b/i;

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export type CreateBusinessInput = {
  id?: string;
  name: string;
  slug: string;
  timezone: string;
  phone: string;
  addressLine1: string;
  city: string;
  region?: string;
  postalCode: string;
  email?: string;
  about?: string;
  tradingName?: string;
  slotIntervalMinutes?: number;
  leadTimeMinutes?: number;
  maxDaysAhead?: number;
  concurrentCapacity?: number;
};

function assertBookingSettings(input: CreateBusinessInput) {
  const interval = input.slotIntervalMinutes ?? 30;
  const lead = input.leadTimeMinutes ?? 60;
  const horizon = input.maxDaysAhead ?? 30;
  const capacity = input.concurrentCapacity ?? 1;
  if (!(SLOT_INTERVALS as readonly number[]).includes(interval)) {
    throw new Error("slotIntervalMinutes must be 10, 15, 20, 30, or 60.");
  }
  if (lead < 0 || lead > 7 * 24 * 60) {
    throw new Error("leadTimeMinutes is out of range.");
  }
  if (horizon < 1 || horizon > 365) {
    throw new Error("maxDaysAhead must be between 1 and 365.");
  }
  if (capacity < 1 || capacity > 50) {
    throw new Error("concurrentCapacity must be between 1 and 50.");
  }
}

function defaultHours() {
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
    const weekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    return {
      dayOfWeek,
      closed: !weekday,
      openTime: weekday ? "09:00" : null,
      closeTime: weekday ? "17:00" : null,
    };
  });
}

export function greetingFor(name: string, slogan?: string | null) {
  const company = name.trim() || "the business";
  const line = slogan?.trim();
  if (line) {
    return `Hello. You've reached ${company}. ${line}`;
  }
  return DEFAULT_GREETING.replace("{business}", company);
}

/** Pickup line spoken to the caller. Old identity greetings are replaced. */
export function spokenGreeting(
  businessName: string,
  stored?: string | null,
  slogan?: string | null,
) {
  const fallback = greetingFor(businessName, slogan);
  const text = stored?.trim();
  if (!text || IDENTITY_GREETING.test(text)) return fallback;
  return text;
}

/** Disclosure is optional. Legacy lines that name Ello stay off. */
export function activeDisclosure(disclosure?: string | null) {
  const text = disclosure?.trim();
  if (!text || IDENTITY_GREETING.test(text)) return null;
  return text;
}

/** Pickup line, plus the optional disclosure when a business has turned it on. */
export function openingLine(
  businessName: string,
  storedGreeting?: string | null,
  slogan?: string | null,
  disclosure?: string | null,
) {
  const greeting = spokenGreeting(businessName, storedGreeting, slogan);
  const text = activeDisclosure(disclosure);
  if (!text) return greeting;
  if (greeting.toLowerCase().includes(text.toLowerCase())) return greeting;
  if (/\bai assistant\b/i.test(greeting)) return greeting;
  return `${greeting} ${text}`;
}

export async function createBusinessWithDefaults(input: CreateBusinessInput) {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error("Business name must be 2–80 characters.");
  }
  if (!isUsTimeZone(input.timezone)) {
    throw new Error("Timezone must be a US IANA zone.");
  }
  assertBookingSettings(input);

  const business = await prisma.business.create({
    data: {
      ...(input.id ? { id: input.id } : {}),
      slug: input.slug,
      name,
      tradingName: input.tradingName?.trim() || null,
      timezone: input.timezone,
      phone: input.phone,
      email: input.email?.trim() || null,
      addressLine1: input.addressLine1,
      city: input.city,
      region: input.region ?? null,
      postalCode: input.postalCode,
      about: input.about ?? null,
      slotIntervalMinutes: input.slotIntervalMinutes ?? 30,
      leadTimeMinutes: input.leadTimeMinutes ?? 60,
      maxDaysAhead: input.maxDaysAhead ?? 30,
      concurrentCapacity: input.concurrentCapacity ?? 1,
      status: "DRAFT",
      openingHours: { create: defaultHours() },
      agentConfigs: {
        create: {
          version: 1,
          agentName: "Ello",
          language: "en",
          greeting: greetingFor(name),
          disclosure: null,
          knowledge: null,
          enabledTools: [...DEFAULT_ENABLED_TOOLS],
          aiProvider: "gemini",
        },
      },
    },
    include: {
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      agentConfigs: true,
      fieldDefs: true,
      services: true,
    },
  });

  return {
    business,
    context: {
      businessId: business.id,
      role: "system" as const,
      actor: "system" as const,
    },
  };
}

export async function setBusinessStatusBySlug(
  slug: string,
  status: "DRAFT" | "LIVE" | "SUSPENDED",
) {
  return prisma.business.update({
    where: { slug },
    data: { status },
  });
}

export async function getBusinessBySlug(slug: string) {
  return prisma.business.findUnique({
    where: { slug },
    include: {
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      services: { where: { active: true }, orderBy: { sortOrder: "asc" } },
      fieldDefs: { orderBy: { sortOrder: "asc" } },
      closures: { orderBy: { date: "asc" } },
      agentConfigs: { orderBy: { version: "desc" }, take: 1 },
    },
  });
}

export async function getBusinessForTenant(ctx: TenantContext) {
  return prisma.business.findFirst({
    where: businessWhere(ctx),
    include: {
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      services: { where: { active: true }, orderBy: { sortOrder: "asc" } },
      fieldDefs: { orderBy: { sortOrder: "asc" } },
      closures: { orderBy: { date: "asc" } },
      agentConfigs: { orderBy: { version: "desc" }, take: 1 },
    },
  });
}

export async function demoTenantContext(): Promise<TenantContext | null> {
  await seedIfEmpty();
  const business = await prisma.business.findUnique({
    where: { slug: DEFAULT_BUSINESS_SLUG },
    select: { id: true },
  });
  if (!business) return null;
  return { businessId: business.id, role: "system", actor: "system" };
}

export async function demoCallContext(): Promise<TenantContext | null> {
  const ctx = await demoTenantContext();
  if (!ctx) return null;
  return { ...ctx, role: "call", actor: "call" };
}

export function currentAgentConfig<T>(
  business: { agentConfigs: readonly T[] },
): T | null {
  return business.agentConfigs[0] ?? null;
}

export function formatPriceFromCents(
  cents: number | null | undefined,
  currency = "USD",
) {
  if (cents == null) return null;
  const fractionDigits = cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(cents / 100);
}

export function formatOpeningHours(
  hours: Array<{
    dayOfWeek: number;
    openTime: string | null;
    closeTime: string | null;
    closed: boolean;
  }>,
) {
  return hours
    .slice()
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((day) => {
      if (day.closed || !day.openTime || !day.closeTime) {
        return `${WEEKDAY_NAMES[day.dayOfWeek]}: closed`;
      }
      return `${WEEKDAY_NAMES[day.dayOfWeek]}: ${day.openTime}–${day.closeTime}`;
    });
}

export async function getStaffDashboard(ctx: TenantContext) {
  const now = new Date();
  const sinceYesterday = new Date(now.getTime() - 1000 * 60 * 60 * 24);
  const business = await getBusinessForTenant(ctx);
  if (!business) return null;

  const [
    appointments,
    recentCalls,
    openFollowUps,
    upcomingCount,
    callsToday,
    bookedCalls,
    openFollowUpCount,
    phoneCalls,
    webTestCalls,
    messageCalls,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        ...tenantWhere(ctx),
        status: { in: ["PENDING", "CONFIRMED"] },
        startsAt: { gte: sinceYesterday },
      },
      include: { customer: true, service: true },
      orderBy: { startsAt: "asc" },
      take: 20,
    }),
    prisma.call.findMany({
      where: tenantWhere(ctx),
      include: {
        customer: true,
        followUps: {
          where: { status: "OPEN" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        appointments: { include: { service: true }, take: 1 },
      },
      orderBy: { startedAt: "desc" },
      take: 20,
    }),
    prisma.followUp.findMany({
      where: { ...tenantWhere(ctx), status: "OPEN" },
      include: {
        customer: true,
        call: { select: { id: true, fromE164: true, startedAt: true, summary: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.appointment.count({
      where: {
        ...tenantWhere(ctx),
        status: "CONFIRMED",
        startsAt: { gte: now },
      },
    }),
    prisma.call.count({
      where: {
        ...tenantWhere(ctx),
        startedAt: { gte: sinceYesterday },
      },
    }),
    prisma.call.count({
      where: { ...tenantWhere(ctx), outcome: "BOOKED" },
    }),
    prisma.followUp.count({
      where: { ...tenantWhere(ctx), status: "OPEN" },
    }),
    prisma.call.count({
      where: { ...tenantWhere(ctx), source: "PHONE" },
    }),
    prisma.call.count({
      where: { ...tenantWhere(ctx), source: "WEB_TEST" },
    }),
    prisma.call.count({
      where: { ...tenantWhere(ctx), outcome: "MESSAGE_TAKEN" },
    }),
  ]);

  return {
    business,
    appointments,
    recentCalls,
    openFollowUps,
    upcomingCount,
    callsToday,
    bookedCalls,
    openFollowUpCount,
    callMix: {
      phone: phoneCalls,
      webTest: webTestCalls,
      messages: messageCalls,
    },
  };
}

export async function getOpenFollowUpNotices(ctx: TenantContext) {
  return prisma.followUp.findMany({
    where: { ...tenantWhere(ctx), status: "OPEN" },
    include: {
      customer: true,
      call: { select: { id: true, startedAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
}

export async function getCallDetail(ctx: TenantContext, callId: string) {
  return prisma.call.findFirst({
    where: { ...tenantWhere(ctx), id: callId },
    include: {
      customer: true,
      followUps: { orderBy: { createdAt: "desc" } },
      appointments: {
        include: { customer: true, service: true },
        orderBy: { startsAt: "desc" },
      },
      events: {
        where: { type: { in: ["TRANSCRIPT", "TOOL_CALL", "TOOL_RESULT"] } },
        orderBy: { sequence: "asc" },
      },
    },
  });
}

export async function markFollowUpDone(ctx: TenantContext, followUpId: string) {
  const existing = await prisma.followUp.findFirst({
    where: { ...tenantWhere(ctx), id: followUpId },
  });
  if (!existing) return null;
  return prisma.followUp.update({
    where: { id: existing.id },
    data: { status: "DONE" },
  });
}
