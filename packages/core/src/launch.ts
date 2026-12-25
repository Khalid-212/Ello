import { prisma } from "@ello/db";
import { currentAgentConfig, spokenGreeting } from "./business";
import { setupStatusFor, type SetupStep } from "./catalog";
import { canEditBusiness } from "./roles";
import { auditActorType, businessWhere, type TenantContext } from "./tenancy";

export type LaunchStepId =
  | SetupStep["id"]
  | "greeting"
  | "number"
  | "test"
  | "live";

export type LaunchStep = {
  id: LaunchStepId;
  label: string;
  href: string;
  done: boolean;
  optional?: boolean;
  hint: string;
};

export type LaunchStatus = {
  complete: boolean;
  live: boolean;
  canGoLive: boolean;
  status: "DRAFT" | "LIVE" | "SUSPENDED";
  steps: LaunchStep[];
  missing: LaunchStep[];
  blockers: LaunchStep[];
};

function greetingReady(businessName: string, greeting?: string | null) {
  return spokenGreeting(businessName, greeting).trim().length >= 8;
}

export function launchStatusFor(input: {
  name: string;
  status: "DRAFT" | "LIVE" | "SUSPENDED";
  addressLine1: string;
  city: string;
  postalCode: string;
  hoursConfirmedAt: Date | null;
  bookingSettingsConfirmedAt: Date | null;
  services: Array<{ active: boolean; kind: string }>;
  greeting?: string | null;
  hasNumber: boolean;
  hasTestCall: boolean;
}): LaunchStatus {
  const catalog = setupStatusFor(input);
  const greetingDone = greetingReady(input.name, input.greeting);
  const live = input.status === "LIVE";
  const steps: LaunchStep[] = [
    ...catalog.steps.map((step) => ({
      ...step,
      hint: "Add this so callers get the right answer.",
    })),
    {
      id: "greeting",
      label: "Greeting",
      href: "/dashboard/settings#agent",
      done: greetingDone,
      hint: "Save the first line callers hear.",
    },
    {
      id: "number",
      label: "Phone number",
      href: "/dashboard/numbers",
      done: input.hasNumber,
      optional: true,
      hint: "Optional. Assign a number if callers should reach you by phone.",
    },
    {
      id: "test",
      label: "Test call",
      href: "/receptionist",
      done: input.hasTestCall,
      optional: true,
      hint: "Place a browser test call from Line.",
    },
    {
      id: "live",
      label: "Go live",
      href: "/dashboard/numbers#live",
      done: live,
      hint: "Open the public Line for callers.",
    },
  ];
  const blockers = steps.filter(
    (step) => !step.done && !step.optional && step.id !== "live",
  );
  const missing = live ? [] : steps.filter((step) => !step.done);
  return {
    complete: live && blockers.length === 0,
    live,
    canGoLive: input.status === "DRAFT" && blockers.length === 0,
    status: input.status,
    steps,
    missing,
    blockers,
  };
}

export async function getLaunchStatus(ctx: TenantContext) {
  const business = await prisma.business.findFirst({
    where: businessWhere(ctx),
    include: {
      services: { select: { active: true, kind: true } },
      agentConfigs: { orderBy: { version: "desc" }, take: 1 },
      phoneNumbers: {
        where: { status: "ASSIGNED" },
        select: { id: true },
        take: 1,
      },
      calls: {
        where: { source: "WEB_TEST" },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!business) return null;
  const agent = currentAgentConfig(business);
  return launchStatusFor({
    name: business.name,
    status: business.status,
    addressLine1: business.addressLine1,
    city: business.city,
    postalCode: business.postalCode,
    hoursConfirmedAt: business.hoursConfirmedAt,
    bookingSettingsConfirmedAt: business.bookingSettingsConfirmedAt,
    services: business.services,
    greeting: agent?.greeting,
    hasNumber: business.phoneNumbers.length > 0,
    hasTestCall: business.calls.length > 0,
  });
}

async function writeAudit(
  ctx: TenantContext,
  action: string,
  targetId: string,
  after: unknown,
) {
  await prisma.auditLog.create({
    data: {
      businessId: ctx.businessId,
      actorType: auditActorType(ctx),
      actorId: ctx.userId ?? null,
      action,
      targetType: "Business",
      targetId,
      after: after as object,
    },
  });
}

export async function goLive(ctx: TenantContext) {
  if (!canEditBusiness(ctx.role)) {
    throw new Error("Only an owner or admin can change business settings.");
  }
  const launch = await getLaunchStatus(ctx);
  if (!launch) throw new Error("Business not found.");
  if (launch.status === "SUSPENDED") {
    throw new Error("This business is suspended.");
  }
  if (launch.status === "LIVE") return launch;
  if (!launch.canGoLive) {
    const first = launch.blockers[0];
    throw new Error(
      first
        ? `Finish ${first.label.toLowerCase()} before going live.`
        : "Finish setup before going live.",
    );
  }
  await prisma.business.update({
    where: { id: ctx.businessId },
    data: { status: "LIVE" },
  });
  await writeAudit(ctx, "business.go_live", ctx.businessId, { status: "LIVE" });
  return getLaunchStatus(ctx);
}

export async function takeOffline(ctx: TenantContext) {
  if (!canEditBusiness(ctx.role)) {
    throw new Error("Only an owner or admin can change business settings.");
  }
  const business = await prisma.business.findFirst({
    where: businessWhere(ctx),
    select: { id: true, status: true },
  });
  if (!business) throw new Error("Business not found.");
  if (business.status === "SUSPENDED") {
    throw new Error("This business is suspended.");
  }
  if (business.status === "DRAFT") return getLaunchStatus(ctx);
  await prisma.business.update({
    where: { id: business.id },
    data: { status: "DRAFT" },
  });
  await writeAudit(ctx, "business.take_offline", business.id, {
    status: "DRAFT",
  });
  return getLaunchStatus(ctx);
}
