import { Type, type FunctionDeclaration } from "@google/genai";
import type { Prisma } from "@ello/db";
import { z } from "zod";
import {
  cancelBooking,
  createBooking,
  findCallerBookings,
  getAvailability,
  rescheduleBooking,
} from "./booking";
import {
  currentAgentConfig,
  formatOpeningHours,
  getBusinessForTenant,
  openingLine,
} from "./business";
import { formatOfferingPrice } from "./catalog";
import {
  appendCallEvent,
  applyCallOutcome,
  getCall,
  markCallBooked,
} from "./calls";
import { recordOutboundOptOut } from "./campaigns";
import { toFieldDefs, type BookingFieldDef } from "./fields";
import {
  createFollowUp,
  enqueueStaffNotification,
  upsertCustomerByPhone,
} from "./follow-up";
import { redactSecrets } from "./outcomes";
import type { TenantContext } from "./tenancy";
import { ToolTimeoutError, withTimeout } from "./timeout";

export const TOOL_TIMEOUT_MS = 4_000;

export const ALL_AGENT_TOOLS = [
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
] as const;

export type AgentToolName = (typeof ALL_AGENT_TOOLS)[number];

const emptySchema = z.object({});
const serviceSlugSchema = z.object({
  serviceSlug: z.string().min(1, "serviceSlug is required"),
});
const availabilitySchema = z.object({
  serviceSlug: z.string().min(1, "serviceSlug is required"),
  date: z.string().min(1, "date is required"),
});
const createBookingSchema = z
  .object({
    customerName: z.string().min(1, "customerName is required"),
    customerPhone: z.string().min(1, "customerPhone is required"),
    serviceSlug: z.string().min(1, "serviceSlug is required"),
    date: z.string().min(1, "date is required"),
    time: z.string().min(1, "time is required"),
    notes: z.string().optional(),
  })
  .passthrough();
const findBookingsSchema = z.object({
  callerPhone: z.string().min(1, "callerPhone is required"),
});
const mutateBookingSchema = z
  .object({
    callerPhone: z.string().min(1, "callerPhone is required"),
    reference: z.string().optional(),
    appointmentId: z.string().optional(),
  })
  .refine((value) => Boolean(value.reference || value.appointmentId), {
    message: "reference or appointmentId is required",
  });
const rescheduleSchema = z
  .object({
    callerPhone: z.string().min(1, "callerPhone is required"),
    date: z.string().min(1, "date is required"),
    time: z.string().min(1, "time is required"),
    reference: z.string().optional(),
    appointmentId: z.string().optional(),
  })
  .refine((value) => Boolean(value.reference || value.appointmentId), {
    message: "reference or appointmentId is required",
  });
const takeMessageSchema = z.object({
  message: z.string().min(1, "message is required"),
  callerName: z.string().optional(),
  callerPhone: z.string().optional(),
});
const endCallSchema = z.object({
  reason: z.string().optional(),
});
const optOutSchema = z.object({
  callerPhone: z.string().optional(),
});

const TOOL_SCHEMAS: Record<AgentToolName, z.ZodType> = {
  get_business_info: emptySchema,
  list_services: emptySchema,
  get_service_info: serviceSlugSchema,
  check_availability: availabilitySchema,
  create_booking: createBookingSchema,
  find_my_bookings: findBookingsSchema,
  reschedule_booking: rescheduleSchema,
  cancel_booking: mutateBookingSchema,
  take_message: takeMessageSchema,
  opt_out: optOutSchema,
  end_call: endCallSchema,
};

function fieldProperty(def: BookingFieldDef) {
  const description = `${def.label}${def.required ? " (required)" : ""}`;
  if (def.type === "NUMBER") {
    return { type: Type.NUMBER, description };
  }
  if (def.type === "SELECT" && def.options && def.options.length > 0) {
    return { type: Type.STRING, description, enum: def.options };
  }
  return { type: Type.STRING, description };
}

function enabledSet(enabled?: string[] | null) {
  if (!enabled) return null;
  return new Set(enabled);
}

export function buildAgentToolDeclarations(
  fields: BookingFieldDef[] = [],
  enabledTools?: string[] | null,
): FunctionDeclaration[] {
  const customProperties: Record<string, ReturnType<typeof fieldProperty>> = {};
  const requiredCustom: string[] = [];
  for (const def of fields) {
    if (def.serviceId) continue;
    customProperties[def.key] = fieldProperty(def);
    if (def.required) requiredCustom.push(def.key);
  }

  const allowed = enabledSet(enabledTools);
  const declarations: FunctionDeclaration[] = [
    {
      name: "get_business_info",
      description:
        "Call when the caller asks about this business: name, address, phone, about text, or opening hours. Do not invent these facts.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: "list_services",
      description:
        "Call when the caller asks what this business offers, including bookable services, visits, menu items, prices, or durations. Returns the live offering list.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: "get_service_info",
      description:
        "Call for details on one offering once you know its slug from list_services.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          serviceSlug: {
            type: Type.STRING,
            description: "Service slug such as oil-change or brake-inspection.",
          },
        },
        required: ["serviceSlug"],
      },
    },
    {
      name: "check_availability",
      description:
        "Check open appointment slots for a bookable offering on a given date (YYYY-MM-DD). Information-only items cannot be booked.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          serviceSlug: { type: Type.STRING },
          date: { type: Type.STRING, description: "Date in YYYY-MM-DD" },
        },
        required: ["serviceSlug", "date"],
      },
    },
    {
      name: "create_booking",
      description:
        "Create a confirmed appointment after collecting name, phone, required custom fields, service, date and time. Only call when the caller has confirmed the details.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          customerName: { type: Type.STRING },
          customerPhone: {
            type: Type.STRING,
            description: "Caller phone number, US format.",
          },
          serviceSlug: { type: Type.STRING },
          date: { type: Type.STRING, description: "YYYY-MM-DD" },
          time: { type: Type.STRING, description: "HH:MM 24h" },
          notes: { type: Type.STRING },
          ...customProperties,
        },
        required: [
          "customerName",
          "customerPhone",
          "serviceSlug",
          "date",
          "time",
          ...requiredCustom,
        ],
      },
    },
    {
      name: "find_my_bookings",
      description:
        "Look up upcoming bookings for this caller using their phone number.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          callerPhone: {
            type: Type.STRING,
            description: "Caller phone number, US format.",
          },
        },
        required: ["callerPhone"],
      },
    },
    {
      name: "reschedule_booking",
      description:
        "Move an existing booking to a new date and time after checking availability.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          callerPhone: { type: Type.STRING },
          reference: {
            type: Type.STRING,
            description: "Spoken booking reference.",
          },
          appointmentId: { type: Type.STRING },
          date: { type: Type.STRING, description: "YYYY-MM-DD" },
          time: { type: Type.STRING, description: "HH:MM 24h" },
        },
        required: ["callerPhone", "date", "time"],
      },
    },
    {
      name: "cancel_booking",
      description: "Cancel an existing booking for this caller.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          callerPhone: { type: Type.STRING },
          reference: { type: Type.STRING },
          appointmentId: { type: Type.STRING },
        },
        required: ["callerPhone"],
      },
    },
    {
      name: "take_message",
      description:
        "Take a callback message for staff when the caller wants a person or the request is out of scope.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          callerName: { type: Type.STRING },
          callerPhone: { type: Type.STRING },
          message: { type: Type.STRING, description: "What the caller asked for." },
        },
        required: ["message"],
      },
    },
    {
      name: "opt_out",
      description:
        "Call immediately when the person asks not to be called again, to be removed, or to opt out. Then confirm they will not be called and end the call.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          callerPhone: {
            type: Type.STRING,
            description:
              "Their phone number in US format. Use the number for this call when you have it.",
          },
        },
      },
    },
    {
      name: "end_call",
      description:
        "Hang up the call. After a brief goodbye, call this when the caller's need is met and they have nothing else, when they say goodbye or thanks that's all, or when they ask to hang up. Do not stay on the line chatting.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          reason: {
            type: Type.STRING,
            description:
              "Short reason such as caller_goodbye, request_hang_up, or done_helping.",
          },
        },
      },
    },
  ];

  if (!allowed) return declarations;
  const filtered = declarations.filter((item) => allowed.has(item.name ?? ""));
  if (!filtered.some((item) => item.name === "opt_out")) {
    const optOut = declarations.find((item) => item.name === "opt_out");
    if (optOut) filtered.push(optOut);
  }
  return filtered;
}

/** Demo declarations with the seeded vehicle_registration field. */
export const AGENT_TOOL_DECLARATIONS = buildAgentToolDeclarations([
  {
    key: "vehicle_registration",
    label: "Vehicle registration",
    type: "TEXT",
    required: true,
    options: null,
    serviceId: null,
  },
]);

function collectFieldValues(
  args: Record<string, unknown>,
  fields: BookingFieldDef[],
) {
  const collected: Record<string, unknown> = {};
  const nested = args.fieldValues;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    Object.assign(collected, nested as Record<string, unknown>);
  }
  for (const def of fields) {
    if (args[def.key] != null) collected[def.key] = args[def.key];
  }
  if (args.registration != null && collected.vehicle_registration == null) {
    collected.vehicle_registration = args.registration;
  }
  return collected;
}

function formatAvailability(result: Awaited<ReturnType<typeof getAvailability>>) {
  if (!result.ok) return result;
  return {
    ok: true,
    date: result.date,
    timezone: result.timezone,
    slots: result.slots,
    openTime: result.openTime,
    closeTime: result.closeTime,
    message: result.message,
    nextDates: result.nextDates,
    service: result.service.name,
    serviceSlug: result.service.slug,
    durationMinutes: result.service.durationMinutes,
  };
}

function invalidInput(error: z.ZodError) {
  return {
    ok: false as const,
    code: "INVALID_INPUT" as const,
    error: error.issues.map((issue) => issue.message).join("; ") || "Invalid input.",
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

type ToolRunContext = {
  callId?: string;
  tenant: TenantContext;
  source?: "PHONE" | "WEB_TEST";
};

async function runNamedTool(
  name: AgentToolName,
  args: Record<string, unknown>,
  context: ToolRunContext,
): Promise<Record<string, unknown>> {
  const ctx = context.tenant;

  switch (name) {
    case "get_business_info": {
      const business = await getBusinessForTenant(ctx);
      if (!business) return { ok: false, error: "Business not found." };
      const agent = currentAgentConfig(business);
      return {
        ok: true,
        name: business.name,
        phone: business.phone,
        timezone: business.timezone,
        address: [
          business.addressLine1,
          business.city,
          business.region,
          business.postalCode,
        ]
          .filter(Boolean)
          .join(", "),
        about: business.about,
        greeting: openingLine(
          business.name,
          agent?.greeting,
          null,
          agent?.disclosure,
        ),
        openingHours: formatOpeningHours(business.openingHours),
      };
    }
    case "list_services": {
      const business = await getBusinessForTenant(ctx);
      if (!business) return { ok: false, error: "Business not found." };
      return {
        ok: true,
        services: business.services.map((service) => ({
          slug: service.slug,
          name: service.name,
          description: service.description,
          kind: service.kind,
          bookable: service.kind === "BOOKABLE",
          durationMinutes: service.durationMinutes,
          priceKind: service.priceKind,
          price: formatOfferingPrice(
            service.priceKind,
            service.priceCents,
            business.currency,
          ),
        })),
      };
    }
    case "get_service_info": {
      const business = await getBusinessForTenant(ctx);
      if (!business) return { ok: false, error: "Business not found." };
      const serviceSlug = String(args.serviceSlug ?? "");
      const service = business.services.find((item) => item.slug === serviceSlug);
      if (!service) return { ok: false, error: "Unknown service." };
      return {
        ok: true,
        slug: service.slug,
        name: service.name,
        description: service.description,
        kind: service.kind,
        bookable: service.kind === "BOOKABLE",
        durationMinutes: service.durationMinutes,
        priceKind: service.priceKind,
        price: formatOfferingPrice(
          service.priceKind,
          service.priceCents,
          business.currency,
        ),
      };
    }
    case "check_availability": {
      return formatAvailability(
        await getAvailability(ctx, {
          serviceSlug: String(args.serviceSlug ?? ""),
          date: String(args.date ?? ""),
        }),
      );
    }
    case "create_booking": {
      const business = await getBusinessForTenant(ctx);
      if (!business) return { ok: false, error: "Business not found." };
      const fieldDefs = toFieldDefs(business.fieldDefs);
      const result = await createBooking(ctx, {
        customerName: String(args.customerName ?? ""),
        customerPhone: String(args.customerPhone ?? ""),
        serviceSlug: String(args.serviceSlug ?? ""),
        date: String(args.date ?? ""),
        time: String(args.time ?? ""),
        notes: args.notes ? String(args.notes) : undefined,
        callId: context.callId,
        fieldValues: collectFieldValues(args, fieldDefs),
        source: context.source ?? "WEB_TEST",
      });

      if (!result.ok) return result;

      if (context.callId) {
        await markCallBooked(ctx, {
          callId: context.callId,
          customerId: result.appointment.customerId,
          summary: `Booked ${result.appointment.service?.name ?? "appointment"} for ${result.appointment.customer.fullName} at ${result.appointment.startsAt.toISOString()} [${result.appointment.reference}]`,
        });
      }

      return {
        ok: true,
        reference: result.appointment.reference,
        startsAt: result.appointment.startsAt.toISOString(),
        endsAt: result.appointment.endsAt.toISOString(),
        timezone: business.timezone,
        service: result.appointment.service?.name,
        customerName: result.appointment.customer.fullName,
        fieldValues: result.appointment.fieldValues,
      };
    }
    case "find_my_bookings": {
      const result = await findCallerBookings(ctx, {
        callerPhone: String(args.callerPhone ?? ""),
      });
      if (!result.ok) return result;
      return {
        ok: true,
        bookings: result.appointments.map((appointment) => ({
          id: appointment.id,
          reference: appointment.reference,
          startsAt: appointment.startsAt.toISOString(),
          service: appointment.service?.name,
          status: appointment.status,
        })),
      };
    }
    case "reschedule_booking": {
      const result = await rescheduleBooking(ctx, {
        callerPhone: String(args.callerPhone ?? ""),
        reference: args.reference ? String(args.reference) : undefined,
        appointmentId: args.appointmentId
          ? String(args.appointmentId)
          : undefined,
        date: String(args.date ?? ""),
        time: String(args.time ?? ""),
      });
      if (!result.ok) return result;
      if (context.callId) {
        await applyCallOutcome(ctx, {
          callId: context.callId,
          outcome: "INFO",
          summary: `Rescheduled booking ${result.appointment.reference}`,
        });
      }
      return {
        ok: true,
        reference: result.appointment.reference,
        startsAt: result.appointment.startsAt.toISOString(),
        endsAt: result.appointment.endsAt.toISOString(),
      };
    }
    case "cancel_booking": {
      const result = await cancelBooking(ctx, {
        callerPhone: String(args.callerPhone ?? ""),
        reference: args.reference ? String(args.reference) : undefined,
        appointmentId: args.appointmentId
          ? String(args.appointmentId)
          : undefined,
      });
      if (!result.ok) return result;
      if (context.callId) {
        await applyCallOutcome(ctx, {
          callId: context.callId,
          outcome: "INFO",
          summary: `Cancelled booking ${result.appointment.reference}`,
        });
      }
      return {
        ok: true,
        reference: result.appointment.reference,
        status: result.appointment.status,
      };
    }
    case "take_message": {
      const message = String(args.message ?? "").trim();
      let customerId: string | undefined;
      if (args.callerPhone) {
        const customer = await upsertCustomerByPhone(ctx, {
          fullName: args.callerName ? String(args.callerName) : undefined,
          phone: String(args.callerPhone),
        });
        if (customer.ok) customerId = customer.customer.id;
      }
      const followUp = await createFollowUp(ctx, {
        reason: message,
        callId: context.callId,
        customerId,
      });
      if (followUp) {
        await enqueueStaffNotification(ctx, followUp.id);
      }
      if (context.callId) {
        await applyCallOutcome(ctx, {
          callId: context.callId,
          outcome: "MESSAGE_TAKEN",
          summary: message,
          customerId,
        });
      }
      return {
        ok: true,
        followUpId: followUp?.id,
        message: "Message saved for the team.",
      };
    }
    case "opt_out": {
      let phone = args.callerPhone ? String(args.callerPhone) : "";
      if (!phone && context.callId) {
        const call = await getCall(ctx, context.callId);
        phone =
          call?.source === "OUTBOUND"
            ? (call.toE164 ?? "")
            : (call?.fromE164 ?? "");
      }
      if (!phone) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: "callerPhone is required.",
        };
      }
      const result = await recordOutboundOptOut(ctx, phone);
      if (!result.ok) return result;
      if (context.callId) {
        await applyCallOutcome(ctx, {
          callId: context.callId,
          outcome: "INFO",
          summary: `Opted out ${result.phoneE164}`,
        });
      }
      return {
        ok: true,
        phoneE164: result.phoneE164,
        message:
          "They are opted out. Confirm they will not be called again, then end the call.",
      };
    }
    case "end_call": {
      if (context.callId) {
        await applyCallOutcome(ctx, {
          callId: context.callId,
          outcome: "INFO",
          summary: args.reason
            ? `Call ended: ${String(args.reason)}`
            : "Ello ended the call after the conversation finished",
        });
      }
      return {
        ok: true,
        shouldEndCall: true,
        reason: args.reason ? String(args.reason) : "done_helping",
        message:
          "Goodbye acknowledged. Finish with one short spoken farewell if you have not already, then the line will close.",
      };
    }
    default:
      return { ok: false, code: "UNKNOWN_TOOL", error: `Unknown tool: ${name}` };
  }
}

export async function executeAgentTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolRunContext & { timeoutMs?: number },
) {
  const ctx = context.tenant;
  if (!ctx?.businessId) return { ok: false, error: "Business is required." };

  const business = await getBusinessForTenant(ctx);
  const agent = business ? currentAgentConfig(business) : null;
  const enabled = Array.isArray(agent?.enabledTools)
    ? (agent.enabledTools as string[])
    : null;

  if (!ALL_AGENT_TOOLS.includes(name as AgentToolName)) {
    return { ok: false, code: "UNKNOWN_TOOL", error: `Unknown tool: ${name}` };
  }

  if (
    enabled &&
    !enabled.includes(name) &&
    name !== "opt_out"
  ) {
    return {
      ok: false,
      code: "TOOL_DISABLED",
      error: `${name} is not enabled for this agent.`,
    };
  }

  const schema = TOOL_SCHEMAS[name as AgentToolName];
  const parsed = schema.safeParse(args);
  if (!parsed.success) return invalidInput(parsed.error);
  const validArgs = asRecord(parsed.data);

  if (context.callId) {
    await appendCallEvent(ctx, {
      callId: context.callId,
      type: "TOOL_CALL",
      role: "assistant",
      payload: redactSecrets({ name, args: validArgs }) as Prisma.InputJsonValue,
    });
  }

  try {
    const result = await withTimeout(
      runNamedTool(name as AgentToolName, validArgs, context),
      context.timeoutMs ?? TOOL_TIMEOUT_MS,
    );
    if (context.callId) {
      await appendCallEvent(ctx, {
        callId: context.callId,
        type: "TOOL_RESULT",
        role: "tool",
        payload: redactSecrets({ name, result }) as Prisma.InputJsonValue,
      });
    }
    return result;
  } catch (error) {
    const timedOut = error instanceof ToolTimeoutError;
    const result = timedOut
      ? { ok: false, code: "TIMEOUT", error: "Tool timed out." }
      : {
          ok: false,
          code: "TOOL_FAILED",
          error: error instanceof Error ? error.message : "Tool failed.",
        };
    if (context.callId) {
      await appendCallEvent(ctx, {
        callId: context.callId,
        type: "TOOL_RESULT",
        role: "tool",
        payload: redactSecrets({ name, result }) as Prisma.InputJsonValue,
      });
    }
    return result;
  }
}

export async function toolDeclarationsForTenant(ctx: TenantContext) {
  const business = await getBusinessForTenant(ctx);
  if (!business) return AGENT_TOOL_DECLARATIONS;
  const agent = currentAgentConfig(business);
  const enabled = Array.isArray(agent?.enabledTools)
    ? (agent.enabledTools as string[])
    : null;
  return buildAgentToolDeclarations(toFieldDefs(business.fieldDefs), enabled);
}

export async function demoToolDeclarations(ctx?: TenantContext) {
  if (!ctx) return AGENT_TOOL_DECLARATIONS;
  return toolDeclarationsForTenant(ctx);
}
