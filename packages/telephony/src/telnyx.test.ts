import { describe, expect, it } from "vitest";
import { FakeTelephonyProvider } from "./fake";
import { parseTelnyxMediaFrame, buildTelnyxMediaFrame } from "./media";
import {
  generateEd25519TestKeys,
  signEd25519Payload,
} from "./signature";
import { createTelephonyProviderFromEnv } from "./index";
import { TelnyxTelephonyProvider } from "./telnyx";

describe("Telnyx webhook signatures", () => {
  it("accepts a valid Ed25519 signature and rejects a missing one", () => {
    const keys = generateEd25519TestKeys();
    const provider = new TelnyxTelephonyProvider({
      publicKey: keys.publicKeyBase64,
    });
    const body = JSON.stringify({ data: { event_type: "call.initiated" } });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signEd25519Payload(keys.privateKey, timestamp, body);

    expect(
      provider.verifyWebhook({
        rawBody: body,
        headers: { signature, timestamp },
      }),
    ).toBe(true);
    expect(
      provider.verifyWebhook({
        rawBody: body,
        headers: { signature: null, timestamp },
      }),
    ).toBe(false);
    expect(
      provider.verifyWebhook({
        rawBody: `${body} `,
        headers: { signature, timestamp },
      }),
    ).toBe(false);
  });

  it("rejects signatures outside the replay window", () => {
    const keys = generateEd25519TestKeys();
    const provider = new TelnyxTelephonyProvider({
      publicKey: keys.publicKeyBase64,
    });
    const body = "{}";
    const timestamp = "1000";
    const signature = signEd25519Payload(keys.privateKey, timestamp, body);
    expect(
      provider.verifyWebhook({
        rawBody: body,
        headers: { signature, timestamp },
        nowSeconds: 1000 + 400,
      }),
    ).toBe(false);
  });
});

describe("Telnyx inbound parse", () => {
  it("reads caller, called, and forwarded numbers", () => {
    const provider = new TelnyxTelephonyProvider({});
    const event = provider.parseInboundEvent(
      JSON.stringify({
        data: {
          id: "evt_1",
          event_type: "call.initiated",
          payload: {
            call_control_id: "v2:abc",
            from: "+15125550100",
            to: "+15125550142",
            original_called_number: "+15125550999",
          },
        },
      }),
    );
    expect(event).toMatchObject({
      providerCallId: "v2:abc",
      fromE164: "+15125550100",
      toE164: "+15125550142",
      forwardedFromE164: "+15125550999",
    });
  });

  it("ignores non-initiated events", () => {
    const provider = new TelnyxTelephonyProvider({});
    expect(
      provider.parseInboundEvent(
        JSON.stringify({
          data: {
            event_type: "call.hangup",
            payload: { call_control_id: "v2:abc" },
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("media frames", () => {
  it("parses inbound μ-law and ignores outbound echo", () => {
    expect(
      parseTelnyxMediaFrame(
        JSON.stringify({
          event: "media",
          media: { payload: "AQID", track: "inbound" },
        }),
      ),
    ).toEqual({ type: "media", payloadBase64: "AQID", track: "inbound" });
    expect(
      parseTelnyxMediaFrame(
        JSON.stringify({
          event: "media",
          media: { payload: "AQID", track: "outbound" },
        }),
      ),
    ).toEqual({ type: "ignored" });
    expect(JSON.parse(buildTelnyxMediaFrame("AQID"))).toMatchObject({
      event: "media",
      media: { payload: "AQID" },
    });
  });
});

describe("Telnyx media connection signatures", () => {
  it("signs the stream URL, not the request body", () => {
    const keys = generateEd25519TestKeys();
    const provider = new TelnyxTelephonyProvider({
      publicKey: keys.publicKeyBase64,
    });
    const streamUrl = "wss://voice.example.com/telephony?token=abc";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signEd25519Payload(keys.privateKey, timestamp, streamUrl);
    expect(
      provider.verifyMediaConnection({
        streamUrl,
        headers: { signature, timestamp },
      }),
    ).toBe(true);
    expect(
      provider.verifyMediaConnection({
        streamUrl: `${streamUrl}&x=1`,
        headers: { signature, timestamp },
      }),
    ).toBe(false);
  });
});

describe("provider from env", () => {
  it("never uses the fake adapter in production", () => {
    const provider = createTelephonyProviderFromEnv({
      NODE_ENV: "production",
    });
    expect(provider.name).toBe("telnyx");
    expect(
      provider.verifyWebhook({
        rawBody: "{}",
        headers: { signature: "x", timestamp: "1" },
      }),
    ).toBe(false);
  });
});

describe("fake provider", () => {
  it("returns unique fake numbers for a US area code", async () => {
    const fake = new FakeTelephonyProvider("secret");
    const numbers = await fake.searchNumbers("512");
    expect(numbers).toHaveLength(8);
    expect(new Set(numbers.map((row) => row.e164)).size).toBe(8);
    expect(numbers[0]?.e164).toBe("+15125550200");
    await expect(fake.buyNumber(numbers[0]!.providerNumberId)).resolves.toEqual({
      e164: "+15125550200",
      providerNumberId: "+15125550200",
    });
    await expect(fake.searchNumbers("12")).resolves.toEqual([]);
  });

  it("verifies HMAC signatures used in local tests", () => {
    const fake = new FakeTelephonyProvider("secret");
    const body = '{"toE164":"+15125550142"}';
    const timestamp = "1700000000";
    const signature = fake.sign(timestamp, body);
    expect(
      fake.verifyWebhook({
        rawBody: body,
        headers: { signature, timestamp },
      }),
    ).toBe(true);
    expect(
      fake.verifyWebhook({
        rawBody: body,
        headers: { signature: "nope", timestamp },
      }),
    ).toBe(false);
  });
});
