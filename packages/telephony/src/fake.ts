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
    return [
      {
        e164: `+1512${areaCode.slice(0, 3).padEnd(7, "0")}`.slice(0, 12),
        providerNumberId: `fake-${areaCode}`,
        locality: "Austin",
        region: "TX",
      },
    ];
  }

  async buyNumber(providerNumberId: string): Promise<PurchasedNumber> {
    this.purchased.push(providerNumberId);
    return {
      e164: "+15125550199",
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
