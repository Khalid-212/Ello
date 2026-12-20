import { createHmac } from "node:crypto";
import { prisma } from "@ello/db";
import Retell from "retell-sdk";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAvailability } from "./booking";
import { createBusinessWithDefaults } from "./business";
import { getCall } from "./calls";
import {
  buildRetellLlmConfig,
  ensureRetellAgent,
  getRetellCallLive,
  handleRetellWebhook,
  resolveRetellVoiceId,
  retellOutcome,
  runRetellTool,
  startRetellWebCall,
  toJsonSchema,
  verifyRetellSignature,
  type RetellApi,
  type RetellSettings,
} from "./retell";
import { resetAppDatabase } from "./test/db";
import { addDaysIso, calendarDateInZone } from "./time";
import type { TenantContext } from "./tenancy";

const SETTINGS: RetellSettings = {
  apiKey: "key_test_retell",
  webhookApiKey: "key_test_retell",
  publicBaseUrl: "https://ello.example.com",
  voiceId: "retell-Cimo",
  model: "tell-1",
};

let n = 0;

function fakeRetell() {
  const calls = {
    llmCreate: [] as unknown[],
    llmUpdate: [] as unknown[],
    agentCreate: [] as unknown[],
    agentUpdate: [] as unknown[],
    webCalls: [] as unknown[],
  };
  const api: RetellApi = {
    llm: {
      create: async (body) => {
        calls.llmCreate.push(body);
        return { llm_id: `llm_${++n}` };
      },
      update: async (_id, body) => {
        calls.llmUpdate.push(body);
        return {};
      },
    },
    agent: {
      create: async (body) => {
        calls.agentCreate.push(body);
        return { agent_id: `agent_${++n}` };
      },
      update: async (_id, body) => {
        calls.agentUpdate.push(body);
        return {};
      },
    },
    call: {
      createWebCall: async (body) => {
        calls.webCalls.push(body);
        return {
          call_id: `call_${++n}`,
          access_token: "token",
          transport: "gateway",
          ice_servers: [],
        };
      },
    },
    voice: {
      list: async () => [
        {
          voice_id: "retell-Cimo",
          voice_name: "Cimo",
          gender: "female",
          provider: "platform",
        },
      ],
    },
  };
  return { api, calls };
}

async function shop(name = "Little Cuts") {
  const created = await createBusinessWithDefaults({
    name,
    slug: `rt-${Math.random().toString(36).slice(2, 10)}`,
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
      slug: "kids-cut",
      name: "Kids cut",
      description: "Haircut for kids",
      durationMinutes: 30,
      kind: "BOOKABLE",
      priceKind: "FROM",
      priceCents: 2500,
      sortOrder: 1,
    },
  });
  return created;
}

async function openSlot(ctx: TenantContext) {
  let date = addDaysIso(calendarDateInZone(new Date(), "America/Chicago"), 2);
  for (let i = 0; i < 10; i += 1) {
    const availability = await getAvailability(ctx, { serviceSlug: "kids-cut", date });
    if (availability.ok && availability.slots.length > 0) {
      return { date, time: availability.slots[0] };
    }
    date = addDaysIso(date, 1);
  }
  throw new Error("No open slot in test horizon");
}

beforeEach(async () => {
  await resetAppDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("retell config", () => {
  it("ignores legacy Gemini and openai live voices when resolving Retell voices", () => {
    expect(resolveRetellVoiceId("Aoede", "retell-Cimo")).toBe("retell-Cimo");
    expect(resolveRetellVoiceId("openai-Harema", "retell-Cimo")).toBe(
      "retell-Cimo",
    );
    expect(resolveRetellVoiceId("retell-Cimo", "retell-Cimo")).toBe("retell-Cimo");
    expect(resolveRetellVoiceId(null, "retell-Cimo")).toBe("retell-Cimo");
  });

  it("converts Gemini schemas to JSON Schema", () => {
    expect(
      toJsonSchema({
        type: "OBJECT",
        properties: {
          date: { type: "STRING", description: "YYYY-MM-DD" },
          tags: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["date"],
      }),
    ).toEqual({
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["date"],
    });
  });

  it("uses Retell's end_call and points custom tools at Ello", () => {
    const config = buildRetellLlmConfig({
      prompt: "You are Ello.",
      greeting: "Hi, Little Cuts!",
      timezone: "America/Chicago",
      declarations: [
        { name: "list_services", description: "List services" },
        { name: "end_call", description: "End" },
      ],
      baseUrl: "https://ello.example.com",
      model: "tell-1",
    });
    expect(config.begin_message).toBe("Hi, Little Cuts!");
    expect(config.general_prompt).toContain("{{current_time_America/Chicago}}");
    expect(config.general_prompt).toContain("{{user_number}}");
    expect(config.general_tools).toEqual([
      expect.objectContaining({
        type: "custom",
        name: "list_services",
        url: "https://ello.example.com/api/retell/tools",
        parameters: { type: "object", properties: {} },
      }),
      expect.objectContaining({ type: "end_call", name: "end_call" }),
    ]);
  });

  it("maps the end of a call to an outcome", () => {
    const base = { call_id: "c", agent_id: "a" };
    expect(retellOutcome({ ...base, disconnection_reason: "dial_failed" }).outcome).toBe("FAILED");
    expect(retellOutcome({ ...base, disconnection_reason: "user_hangup" }).outcome).toBe("ABANDONED");
    expect(
      retellOutcome({
        ...base,
        disconnection_reason: "agent_hangup",
        transcript_object: [{ role: "user", content: "Do you do kids cuts?" }],
      }).outcome,
    ).toBe("INFO");
  });
});

describe("retell signature", () => {
  it("accepts Retell-signed bodies and rejects tampering, wrong keys, and missing headers", async () => {
    const body = JSON.stringify({ event: "call_started" });
    const signature = await Retell.sign(body, SETTINGS.apiKey);
    expect(await verifyRetellSignature(body, SETTINGS.apiKey, signature)).toBe(true);
    expect(await verifyRetellSignature(`${body} `, SETTINGS.apiKey, signature)).toBe(false);
    expect(await verifyRetellSignature(body, "other_key", signature)).toBe(false);
    expect(await verifyRetellSignature(body, SETTINGS.apiKey, null)).toBe(false);
    expect(await verifyRetellSignature(body, SETTINGS.apiKey, "garbage")).toBe(false);
  });

  it("rejects stale signatures", async () => {
    const body = "{}";
    const old = Date.now() - 10 * 60 * 1000;
    const digest = createHmac("sha256", SETTINGS.apiKey)
      .update(`${body}${old}`)
      .digest("hex");
    const signature = `v=${old},d=${digest}`;
    expect(await verifyRetellSignature(body, SETTINGS.apiKey, signature)).toBe(false);
  });
});

describe("retell agent sync", () => {
  it("creates once, skips unchanged config, and updates when the greeting changes", async () => {
    const created = await shop();
    const { api, calls } = fakeRetell();

    const first = await ensureRetellAgent(created.context, SETTINGS, api);
    const again = await ensureRetellAgent(created.context, SETTINGS, api);
    expect(again).toEqual(first);
    expect(calls.llmCreate).toHaveLength(1);
    expect(calls.agentCreate).toHaveLength(1);
    expect(calls.agentCreate[0]).toMatchObject({
      voice_id: "retell-Cimo",
      language: "en-US",
      webhook_url: "https://ello.example.com/api/retell/webhook",
      responsiveness: 0.9,
      interruption_sensitivity: 0.8,
      enable_dynamic_responsiveness: true,
      reminder_max_count: 0,
      stt_mode: "accurate",
      response_engine: { type: "retell-llm", llm_id: first.llmId },
    });

    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: { greeting: "Hi, this is Little Cuts!" },
    });
    await ensureRetellAgent(created.context, SETTINGS, api);
    expect(calls.llmCreate).toHaveLength(1);
    expect(calls.llmUpdate).toHaveLength(1);
    expect(calls.llmUpdate[0]).toMatchObject({ begin_message: "Hi, this is Little Cuts!" });
  });

  it("requires a public base URL", async () => {
    const created = await shop();
    const { api } = fakeRetell();
    await expect(
      ensureRetellAgent(created.context, { ...SETTINGS, publicBaseUrl: null }, api),
    ).rejects.toThrow(/RETELL_PUBLIC_BASE_URL/);
  });

  it("applies tenant timing from AgentConfig", async () => {
    const created = await shop();
    const { api, calls } = fakeRetell();
    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: {
        retellResponsiveness: 0.95,
        retellInterruptionSensitivity: 0.7,
      },
    });
    await ensureRetellAgent(created.context, SETTINGS, api);
    expect(calls.agentCreate[0]).toMatchObject({
      responsiveness: 0.95,
      interruption_sensitivity: 0.7,
    });
  });
});

describe("retell calls", () => {
  it("runs a web call end to end through webhooks", async () => {
    const created = await shop();
    const { api, calls } = fakeRetell();
    const started = await startRetellWebCall(created.context, SETTINGS, api);
    expect(calls.webCalls[0]).toMatchObject({
      agent_version: "latest",
      metadata: { elloCallId: started.callId, businessId: created.business.id },
    });

    const business = await prisma.business.findUniqueOrThrow({
      where: { id: created.business.id },
    });
    const payload = {
      call_id: started.retellCallId,
      agent_id: business.retellAgentId!,
      call_type: "web_call" as const,
      metadata: { elloCallId: started.callId, businessId: created.business.id },
    };
    const turns = [
      { role: "agent", content: "Hi, Little Cuts!" },
      { role: "user", content: "Are you open Saturday?" },
      { role: "agent", content: "We are" },
    ];

    await handleRetellWebhook({ event: "call_started", call: payload });
    await handleRetellWebhook({
      event: "transcript_updated",
      call: { ...payload, transcript_object: turns },
    });
    let live = await getRetellCallLive(created.context, started.callId);
    expect(live?.turns.map((turn) => turn.role)).toEqual(["assistant", "caller"]);

    const ended = {
      ...payload,
      disconnection_reason: "user_hangup",
      duration_ms: 42_400,
      transcript_object: [
        ...turns.slice(0, 2),
        { role: "agent", content: "We are, from eight to six." },
      ],
    };
    await handleRetellWebhook({ event: "call_ended", call: ended });
    await handleRetellWebhook({ event: "call_ended", call: ended });
    await handleRetellWebhook({
      event: "call_analyzed",
      call: { ...ended, call_analysis: { call_summary: "Asked about Saturday hours." } },
    });

    live = await getRetellCallLive(created.context, started.callId);
    expect(live?.turns.map((turn) => turn.text)).toEqual([
      "Hi, Little Cuts!",
      "Are you open Saturday?",
      "We are, from eight to six.",
    ]);
    expect(live?.outcome).toBe("INFO");
    expect(live?.summary).toBe("Asked about Saturday hours.");
    expect(live?.endedAt).not.toBeNull();
    const usage = await prisma.usageRecord.findMany({ where: { callId: started.callId } });
    expect(usage).toEqual([
      expect.objectContaining({ kind: "VOICE_AGENT_SECONDS", quantity: 42 }),
    ]);
  });

  it("books a phone call as a PHONE booking under the agent's business", async () => {
    const created = await shop();
    const { api } = fakeRetell();
    const { agentId } = await ensureRetellAgent(created.context, SETTINGS, api);
    const slot = await openSlot(created.context);
    const call = {
      call_id: "call_phone_1",
      agent_id: agentId,
      call_type: "phone_call" as const,
      from_number: "+15125550177",
      to_number: "+15125550142",
    };

    const result = await runRetellTool({
      name: "create_booking",
      args: {
        customerName: "Mia",
        customerPhone: "5125550177",
        serviceSlug: "kids-cut",
        date: slot.date,
        time: slot.time,
      },
      call,
    });
    expect(result).toMatchObject({ ok: true });

    const stored = await prisma.call.findUniqueOrThrow({
      where: { providerCallId: "call_phone_1" },
    });
    expect(stored).toMatchObject({
      source: "PHONE",
      outcome: "BOOKED",
      fromE164: "+15125550177",
      aiProvider: "retell",
    });
    const appointment = await prisma.appointment.findFirstOrThrow({
      where: { businessId: created.business.id },
    });
    expect(appointment.source).toBe("PHONE");
  });

  it("ignores unknown agents and metadata pointing at another business", async () => {
    const a = await shop("Shop A");
    const b = await shop("Shop B");
    const { api } = fakeRetell();
    const { agentId } = await ensureRetellAgent(a.context, SETTINGS, api);

    expect(
      await runRetellTool({
        name: "list_services",
        args: {},
        call: { call_id: "x1", agent_id: "agent_unknown" },
      }),
    ).toBeNull();
    expect(
      await handleRetellWebhook({
        event: "call_started",
        call: {
          call_id: "x2",
          agent_id: agentId,
          metadata: { businessId: b.business.id },
        },
      }),
    ).toEqual({ handled: false });
    expect(await prisma.call.count()).toBe(0);

    const other = await startRetellWebCall(b.context, SETTINGS, fakeRetell().api);
    await handleRetellWebhook({
      event: "call_started",
      call: { call_id: "x3", agent_id: agentId, metadata: { elloCallId: other.callId } },
    });
    expect(await getCall(a.context, other.callId)).toBeNull();
    const bCall = await getCall(b.context, other.callId);
    expect(bCall?.providerCallId).not.toBe("x3");
  });
});
