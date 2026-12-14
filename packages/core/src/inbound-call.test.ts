import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createBusinessWithDefaults } from "./business";
import { claimCallForGateway, getCall } from "./calls";
import { routeInboundCall } from "./inbound-call";
import { resetAppDatabase } from "./test/db";
import { verifyVoiceToken, voiceSigningSecret } from "./voice-token";

const SECRET = "test-secret-at-least-32-characters-long";

async function liveShop() {
  const created = await createBusinessWithDefaults({
    name: "Phone Shop",
    slug: `ph-${Math.random().toString(36).slice(2, 10)}`,
    timezone: "America/Chicago",
    phone: "+15125550100",
    addressLine1: "1 Main St",
    city: "Austin",
    region: "TX",
    postalCode: "78701",
  });
  await prisma.business.update({
    where: { id: created.business.id },
    data: { status: "LIVE" },
  });
  await prisma.phoneNumber.create({
    data: {
      e164: "+15125550142",
      provider: "fake",
      status: "ASSIGNED",
      businessId: created.business.id,
    },
  });
  return created;
}

describe("inbound call routing", () => {
  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("streams an assigned live number and is idempotent on provider call id", async () => {
    const shop = await liveShop();
    const env = {
      ...process.env,
      BETTER_AUTH_SECRET: SECRET,
      VOICE_GATEWAY_URL: "http://127.0.0.1:8787",
    };
    const first = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:same-call",
        fromE164: "+15125550999",
        toE164: "+15125550142",
        forwardedFromE164: "+15125550888",
      },
      env,
    );
    expect(first.action).toBe("stream");
    if (first.action !== "stream") return;
    expect(first.alreadyClaimed).toBe(false);
    expect(first.businessId).toBe(shop.business.id);
    expect(first.streamUrl).toContain("/telephony?token=");
    const payload = verifyVoiceToken(first.token, voiceSigningSecret(env));
    expect(payload).toMatchObject({
      callId: first.callId,
      source: "PHONE",
      businessId: shop.business.id,
    });

    const second = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:same-call",
        fromE164: "+15125550999",
        toE164: "+15125550142",
      },
      env,
    );
    expect(second.action).toBe("stream");
    if (second.action !== "stream") return;
    expect(second.callId).toBe(first.callId);

    const call = await getCall(
      { businessId: shop.business.id, role: "call", actor: "call" },
      first.callId,
    );
    expect(call?.fromE164).toBe("+15125550999");
    expect(call?.forwardedFromE164).toBe("+15125550888");
    expect(call?.source).toBe("PHONE");
  });

  it("rejects unassigned, draft, and suspended numbers", async () => {
    const shop = await liveShop();
    const env = { ...process.env, BETTER_AUTH_SECRET: SECRET };

    const unknown = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:unknown",
        fromE164: "+15125550999",
        toE164: "+15125550000",
      },
      env,
    );
    expect(unknown).toMatchObject({ action: "reject", reason: "unassigned" });

    await prisma.business.update({
      where: { id: shop.business.id },
      data: { status: "DRAFT" },
    });
    const draft = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:draft",
        fromE164: "+15125550999",
        toE164: "+15125550142",
      },
      env,
    );
    expect(draft).toMatchObject({ action: "reject", reason: "draft" });

    await prisma.business.update({
      where: { id: shop.business.id },
      data: { status: "SUSPENDED" },
    });
    const suspended = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:susp",
        fromE164: "+15125550999",
        toE164: "+15125550142",
      },
      env,
    );
    expect(suspended).toMatchObject({ action: "reject", reason: "suspended" });
  });

  it("claims a call token once", async () => {
    const shop = await liveShop();
    const env = { ...process.env, BETTER_AUTH_SECRET: SECRET };
    const routed = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:claim",
        fromE164: "+15125550999",
        toE164: "+15125550142",
      },
      env,
    );
    expect(routed.action).toBe("stream");
    if (routed.action !== "stream") return;
    const tenant = {
      businessId: shop.business.id,
      role: "call" as const,
      actor: "call" as const,
    };
    expect(await claimCallForGateway(tenant, routed.callId)).toBe(true);
    expect(await claimCallForGateway(tenant, routed.callId)).toBe(false);

    const replay = await routeInboundCall(
      {
        provider: "fake",
        providerCallId: "v2:claim",
        fromE164: "+15125550999",
        toE164: "+15125550142",
      },
      env,
    );
    expect(replay).toMatchObject({
      action: "stream",
      alreadyClaimed: true,
      callId: routed.callId,
    });
  });
});
