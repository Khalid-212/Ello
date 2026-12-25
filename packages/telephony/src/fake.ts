import { createHmac, timingSafeEqual } from "node:crypto";
import { parseTelnyxMediaFrame, buildTelnyxMediaFrame } from "./media";
import type {
  AvailableNumber,
  InboundCallEvent,
  PurchasedNumber,
  SpeakAndHangupInput,
  StreamStartInput,
  TelephonyProvider,
  TelephonyWebhookHeaders,
} from "./types";

export class FakeTelephonyProvider implements TelephonyProvider {
  readonly name = "fake";
  readonly answered: StreamStartInput[] = [];
  readonly spoken: SpeakAndHangupInput[] = [];
  readonly hungUp: string[] = [];
  readonly released: string[] = [];
  readonly purchased: string[] = [];

  constructor(private readonly secret = "fake-telephony-secret") {}

  verifyWebhook(input: {
    rawBody: string;
    headers: TelephonyWebhookHeaders;
    nowSeconds?: number;
  }) {
    if (!input.headers.signature || !input.headers.timestamp) return false;
    const expected = this.sign(input.headers.timestamp, input.rawBody);
    const left = Buffer.from(input.headers.signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }

  parseInboundEvent(rawBody: string): InboundCallEvent | null {
    try {
      const parsed = JSON.parse(rawBody) as Partial<InboundCallEvent> & {
        eventType?: string;
      };
      if (
        typeof parsed.providerCallId !== "string" ||
        typeof parsed.fromE164 !== "string" ||
        typeof parsed.toE164 !== "string"
      ) {
        return null;
      }
      return {
        provider: this.name,
        eventId: parsed.eventId ?? parsed.providerCallId,
        eventType: parsed.eventType ?? "call.initiated",
        providerCallId: parsed.providerCallId,
        fromE164: parsed.fromE164,
        toE164: parsed.toE164,
        forwardedFromE164: parsed.forwardedFromE164 ?? null,
      };
    } catch {
      return null;
    }
  }

  async answerAndStream(input: StreamStartInput) {
    this.answered.push(input);
  }

  async speakAndHangup(input: SpeakAndHangupInput) {
    this.spoken.push(input);
  }

  async hangup(providerCallId: string) {
    this.hungUp.push(providerCallId);
  }

  async searchNumbers(areaCode: string): Promise<AvailableNumber[]> {
    const code = areaCode.replace(/\D/g, "").slice(0, 3);
    if (!/^[2-9]\d{2}$/.test(code)) return [];
    return Array.from({ length: 8 }, (_, index) => {
      const line = String(200 + index).padStart(4, "0");
      const e164 = `+1${code}555${line}`;
      return {
        e164,
        providerNumberId: e164,
        locality: "Local",
        region: "US",
      };
    });
  }

  async buyNumber(providerNumberId: string): Promise<PurchasedNumber> {
    if (!/^\+1[2-9]\d{9}$/.test(providerNumberId)) {
      throw new Error("Unknown number.");
    }
    this.purchased.push(providerNumberId);
    return {
      e164: providerNumberId,
      providerNumberId,
    };
  }

  async releaseNumber(providerNumberId: string) {
    this.released.push(providerNumberId);
  }

  parseMediaFrame(raw: string) {
    return parseTelnyxMediaFrame(raw);
  }

  buildMediaFrame(ulawBase64: string) {
    return buildTelnyxMediaFrame(ulawBase64);
  }

  sign(timestamp: string, payload: string) {
    return createHmac("sha256", this.secret)
      .update(`${timestamp}|${payload}`)
      .digest("base64url");
  }
}
