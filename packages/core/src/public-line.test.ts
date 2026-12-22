import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createBusinessWithDefaults } from "./business";
import { getCall } from "./calls";
import { resetAppDatabase } from "./test/db";
import {
  allowPublicCallStart,
  getPublicLine,
  PUBLIC_CALL_RATE_LIMIT,
  resetPublicCallRateLimit,
  publicLineShare,
  startPublicWebCall,
} from "./public-line";
import { runRetellTool, type RetellApi, type RetellSettings } from "./retell";

const SETTINGS: RetellSettings = {
  apiKey: "key_test_retell",
  webhookApiKey: "key_test_retell",
  publicBaseUrl: "https://ello.example.com",
  voiceId: "retell-Cimo",
  model: "tell-1",
};

let n = 0;

function fakeRetell(): RetellApi {
  return {
    llm: {
      create: async () => ({ llm_id: `llm_${++n}` }),
      update: async () => ({}),
    },
    agent: {
      create: async () => ({ agent_id: `agent_${++n}` }),
      update: async () => ({}),
    },
    call: {
      createWebCall: async () => ({
        call_id: `call_${++n}`,
        access_token: "token",
        transport: "gateway",
        ice_servers: [],
      }),
    },
    voice: { list: async () => [] },
  };
}

async function shop(status: "DRAFT" | "LIVE" | "SUSPENDED", name: string) {
  const created = await createBusinessWithDefaults({
    name,
    slug: `pub-${Math.random().toString(36).slice(2, 10)}`,
    timezone: "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main St",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
  });
  if (status !== "DRAFT") {
    await prisma.business.update({
      where: { id: created.business.id },
      data: { status },
    });
  }
  return created;
}

describe("publicLineShare", () => {
  it("builds a LIVE public URL and keeps DRAFT closed", () => {
    expect(
      publicLineShare({
        slug: "harbor-cafe",
        status: "LIVE",
        baseUrl: "https://ello.example.com/",
      }),
    ).toEqual({
      ready: true,
      url: "https://ello.example.com/call/harbor-cafe",
    });
    expect(
      publicLineShare({
        slug: "harbor-cafe",
        status: "DRAFT",
        baseUrl: "https://ello.example.com",
      }),
    ).toEqual({ ready: false });
    expect(
      publicLineShare({
        slug: "harbor-cafe",
        status: "SUSPENDED",
        baseUrl: "https://ello.example.com",
      }),
    ).toEqual({ ready: false });
    expect(
      publicLineShare({
        slug: "  ",
        status: "LIVE",
        baseUrl: "https://ello.example.com",
      }),
    ).toEqual({ ready: false });
  });
});

describe("public line", () => {
  beforeEach(async () => {
    resetPublicCallRateLimit();
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("opens only a LIVE business slug", async () => {
    const live = await shop("LIVE", "Harbor Cafe");
    const draft = await shop("DRAFT", "Draft Shop");
    const suspended = await shop("SUSPENDED", "Closed Shop");

    await expect(getPublicLine(live.business.slug)).resolves.toMatchObject({
      id: live.business.id,
      name: "Harbor Cafe",
    });
    await expect(getPublicLine(draft.business.slug)).resolves.toBeNull();
    await expect(getPublicLine(suspended.business.slug)).resolves.toBeNull();
    await expect(getPublicLine("missing-shop")).resolves.toBeNull();
    await expect(getPublicLine("  ")).resolves.toBeNull();
  });

  it("starts a public web call on the slug business only", async () => {
    const live = await shop("LIVE", "Harbor Cafe");
    const other = await shop("LIVE", "Other Shop");
    const started = await startPublicWebCall(
      live.business.slug,
      SETTINGS,
      fakeRetell(),
    );
    expect(started?.businessId).toBe(live.business.id);
    const call = await getCall(
      { businessId: live.business.id, role: "call", actor: "call" },
      started!.callId,
    );
    expect(call?.source).toBe("WEB_TEST");
    expect(
      await getCall(
        { businessId: other.business.id, role: "call", actor: "call" },
        started!.callId,
      ),
    ).toBeNull();
  });

  it("lets a public call take a message for that business", async () => {
    const live = await shop("LIVE", "Harbor Cafe");
    const started = await startPublicWebCall(
      live.business.slug,
      SETTINGS,
      fakeRetell(),
    );
    const business = await prisma.business.findUniqueOrThrow({
      where: { id: live.business.id },
    });
    const result = await runRetellTool({
      name: "take_message",
      args: {
        callerName: "Sam",
        callerPhone: "5125550199",
        message: "Need a call back",
      },
      call: {
        call_id: started!.retellCallId,
        agent_id: business.retellAgentId!,
        call_type: "web_call",
        metadata: { elloCallId: started!.callId, businessId: live.business.id },
      },
    });
    expect(result).toMatchObject({ ok: true });
    expect(await prisma.followUp.count({ where: { businessId: live.business.id } })).toBe(1);
  });

  it("rate-limits public call starts per IP", () => {
    const ip = "203.0.113.10";
    for (let i = 0; i < PUBLIC_CALL_RATE_LIMIT.max; i += 1) {
      expect(allowPublicCallStart(ip, 1_000)).toBe(true);
    }
    expect(allowPublicCallStart(ip, 1_000)).toBe(false);
    expect(allowPublicCallStart("203.0.113.11", 1_000)).toBe(true);
    expect(
      allowPublicCallStart(ip, 1_000 + PUBLIC_CALL_RATE_LIMIT.windowMs),
    ).toBe(true);
  });
});
