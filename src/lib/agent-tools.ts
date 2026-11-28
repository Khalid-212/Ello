import { Type, type FunctionDeclaration } from "@google/genai";
import {
  createAppointment,
  getAvailableSlots,
  listActiveServices,
} from "@/lib/appointments";
import {
  formatOpeningHours,
  formatPriceFromPence,
  getDealershipBySlug,
} from "@/lib/dealership";
import { prisma } from "@/lib/prisma";

export const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "get_dealership_info",
    description:
      "Get dealership name, address, phone, about text, opening hours, and transfer targets.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "list_services",
    description:
      "List active workshop services with duration and starting price.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "get_service_info",
    description: "Get details for one service by slug.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceSlug: {
          type: Type.STRING,
          description:
            "Service slug such as oil-change, general-service, brake-inspection, tyre-replacement, diagnostics.",
        },
      },
      required: ["serviceSlug"],
    },
  },
  {
    name: "check_availability",
    description:
      "Check open appointment slots for a service on a given date (YYYY-MM-DD).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceSlug: { type: Type.STRING },
        date: {
          type: Type.STRING,
          description: "Date in YYYY-MM-DD",
        },
      },
      required: ["serviceSlug", "date"],
    },
  },
  {
    name: "create_booking",
    description:
      "Create a confirmed workshop appointment after collecting name, registration, service, date and time. Only call when the caller has confirmed the details.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING },
        customerPhone: { type: Type.STRING },
        registration: { type: Type.STRING },
        serviceSlug: { type: Type.STRING },
        date: { type: Type.STRING, description: "YYYY-MM-DD" },
        time: { type: Type.STRING, description: "HH:MM 24h" },
        notes: { type: Type.STRING },
      },
      required: [
        "customerName",
        "registration",
        "serviceSlug",
        "date",
        "time",
      ],
    },
  },
  {
    name: "end_call",
    description:
      "End the phone call after the conversation is finished. Call this when the caller says goodbye, asks to hang up, or clearly no longer needs help. Say a brief warm goodbye first, then call this tool.",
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

export async function executeAgentTool(
  name: string,
  args: Record<string, unknown>,
  context: { callId?: string },
) {
  switch (name) {
    case "get_dealership_info": {
      const dealership = await getDealershipBySlug();
      if (!dealership) return { ok: false, error: "Dealership not found." };
      return {
        ok: true,
        name: dealership.name,
        phone: dealership.phone,
        address: `${dealership.addressLine1}, ${dealership.city} ${dealership.postcode}`,
        about: dealership.about,
        openingHours: formatOpeningHours(dealership.openingHours),
        transferTargets: dealership.transferTargets.map((target) => ({
          name: target.name,
          role: target.role,
          extension: target.extension,
        })),
      };
    }
    case "list_services": {
      const services = await listActiveServices();
      return {
        ok: true,
        services: services.map((service) => ({
          slug: service.slug,
          name: service.name,
          description: service.description,
          durationMinutes: service.durationMinutes,
          priceFrom: formatPriceFromPence(service.priceFromPence),
        })),
      };
    }
    case "get_service_info": {
      const serviceSlug = String(args.serviceSlug ?? "");
      const services = await listActiveServices();
      const service = services.find((item) => item.slug === serviceSlug);
      if (!service) return { ok: false, error: "Unknown service." };
      return {
        ok: true,
        slug: service.slug,
        name: service.name,
        description: service.description,
        durationMinutes: service.durationMinutes,
        priceFrom: formatPriceFromPence(service.priceFromPence),
      };
    }
    case "check_availability": {
      return getAvailableSlots({
        serviceSlug: String(args.serviceSlug ?? ""),
        date: String(args.date ?? ""),
      });
    }
    case "create_booking": {
      const result = await createAppointment({
        customerName: String(args.customerName ?? ""),
        customerPhone: args.customerPhone
          ? String(args.customerPhone)
          : undefined,
        registration: String(args.registration ?? ""),
        serviceSlug: String(args.serviceSlug ?? ""),
        date: String(args.date ?? ""),
        time: String(args.time ?? ""),
        notes: args.notes ? String(args.notes) : undefined,
        callId: context.callId,
      });

      if (!result.ok) return result;

      if (context.callId) {
        await prisma.call.update({
          where: { id: context.callId },
          data: {
            outcome: "BOOKED",
            customerId: result.appointment.customerId,
            summary: `Booked ${result.appointment.serviceType.name} for ${result.appointment.customer.fullName} (${result.appointment.vehicle.registration}) at ${result.appointment.startsAt.toISOString()} [${result.appointment.confirmationCode}]`,
          },
        });
      }

      return {
        ok: true,
        confirmationCode: result.appointment.confirmationCode,
        startsAt: result.appointment.startsAt.toISOString(),
        endsAt: result.appointment.endsAt.toISOString(),
        service: result.appointment.serviceType.name,
        customerName: result.appointment.customer.fullName,
        registration: result.appointment.vehicle.registration,
      };
    }
    case "end_call": {
      return {
        ok: true,
        shouldEndCall: true,
        reason: args.reason ? String(args.reason) : "done_helping",
        message:
          "Goodbye acknowledged. Finish with one short spoken farewell if you have not already, then the line will close.",
      };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}
