import { z } from "zod";
import { parseTelnyxMediaFrame, buildTelnyxMediaFrame } from "./media";
import { verifyEd25519Signature } from "./signature";
import type {
  AvailableNumber,
  InboundCallEvent,
  PurchasedNumber,
  SpeakAndHangupInput,
  StreamStartInput,
  TelephonyProvider,
  TelephonyWebhookHeaders,
} from "./types";

const inboundSchema = z.object({
  data: z.object({
    id: z.string().optional(),
    event_type: z.string(),
    payload: z
      .object({
        call_control_id: z.string().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        forwarded_from: z.string().optional().nullable(),
        original_called_number: z.string().optional().nullable(),
        diversion: z.string().optional().nullable(),
      })
      .passthrough(),
  }),
});

const UNASSIGNED_LINE =
  "We're sorry, this number is not in service. Goodbye.";

export class TelnyxTelephonyProvider implements TelephonyProvider {
  readonly name = "telnyx";

  constructor(
    private readonly options: {
      apiKey?: string;
      publicKey?: string;
      connectionId?: string;
      fetchImpl?: typeof fetch;
    },
  ) {}

  verifyWebhook(input: {
    rawBody: string;
    headers: TelephonyWebhookHeaders;
    nowSeconds?: number;
  }) {
    if (!this.options.publicKey) return false;
    return verifyEd25519Signature({
      publicKeyBase64: this.options.publicKey,
      timestamp: input.headers.timestamp,
      signatureBase64: input.headers.signature,
      payload: input.rawBody,
      nowSeconds: input.nowSeconds,
    });
  }

  verifyMediaConnection(input: {
    streamUrl: string;
    headers: TelephonyWebhookHeaders;
    nowSeconds?: number;
  }) {
    if (!this.options.publicKey) return false;
    return verifyEd25519Signature({
      publicKeyBase64: this.options.publicKey,
      timestamp: input.headers.timestamp,
      signatureBase64: input.headers.signature,
      payload: input.streamUrl,
      nowSeconds: input.nowSeconds,
    });
  }

  parseInboundEvent(rawBody: string): InboundCallEvent | null {
    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      return null;
    }
    const parsed = inboundSchema.safeParse(json);
    if (!parsed.success) return null;
    if (parsed.data.data.event_type !== "call.initiated") return null;
    const payload = parsed.data.data.payload;
    if (!payload.call_control_id || !payload.to || !payload.from) return null;
    return {
      provider: this.name,
      eventId: parsed.data.data.id ?? payload.call_control_id,
      eventType: parsed.data.data.event_type,
      providerCallId: payload.call_control_id,
      fromE164: payload.from,
      toE164: payload.to,
      forwardedFromE164:
        payload.forwarded_from ||
        payload.original_called_number ||
        payload.diversion ||
        null,
    };
  }

  async answerAndStream(input: StreamStartInput) {
    await this.callAction(input.providerCallId, "answer", {});
    await this.callAction(input.providerCallId, "streaming_start", {
      stream_url: input.streamUrl,
      stream_track: "inbound_track",
      stream_codec: "PCMU",
      stream_bidirectional_mode: "rtp",
      stream_bidirectional_codec: "PCMU",
      stream_bidirectional_target_legs: "self",
    });
  }

  async speakAndHangup(input: SpeakAndHangupInput) {
    await this.callAction(input.providerCallId, "answer", {});
    await this.callAction(input.providerCallId, "speak", {
      payload: input.text || UNASSIGNED_LINE,
      voice: "female",
      language: "en-US",
    });
    await this.callAction(input.providerCallId, "hangup", {});
  }

  async hangup(providerCallId: string) {
    await this.callAction(providerCallId, "hangup", {});
  }

  async searchNumbers(areaCode: string): Promise<AvailableNumber[]> {
    const params = new URLSearchParams({
      "filter[country_code]": "US",
      "filter[national_destination_code]": areaCode,
      "filter[features]": "voice",
      "filter[limit]": "10",
    });
    const json = await this.api("GET", `/v2/available_phone_numbers?${params}`);
    const data = Array.isArray(json.data) ? json.data : [];
    const numbers: AvailableNumber[] = [];
    for (const row of data) {
      const record = row as Record<string, unknown>;
      const e164 = String(record.phone_number ?? "");
      if (!e164) continue;
      numbers.push({
        e164,
        providerNumberId: e164,
        locality: typeof record.locality === "string" ? record.locality : undefined,
        region:
          typeof record.administrative_area === "string"
            ? record.administrative_area
            : undefined,
      });
    }
    return numbers;
  }

  async buyNumber(providerNumberId: string): Promise<PurchasedNumber> {
    const json = await this.api("POST", "/v2/phone_numbers", {
      phone_number: providerNumberId,
      connection_id: this.options.connectionId,
    });
    const data = (json.data ?? {}) as Record<string, unknown>;
    const e164 = String(data.phone_number ?? providerNumberId);
    return {
      e164,
      providerNumberId: String(data.id ?? providerNumberId),
    };
  }

  async releaseNumber(providerNumberId: string) {
    await this.api("DELETE", `/v2/phone_numbers/${encodeURIComponent(providerNumberId)}`);
  }

  parseMediaFrame(raw: string) {
    return parseTelnyxMediaFrame(raw);
  }

  buildMediaFrame(ulawBase64: string) {
    return buildTelnyxMediaFrame(ulawBase64);
  }

  private async callAction(
    callControlId: string,
    action: string,
    body: Record<string, unknown>,
  ) {
    await this.api(
      "POST",
      `/v2/calls/${encodeURIComponent(callControlId)}/actions/${action}`,
      body,
    );
  }

  private async api(
    method: string,
    path: string,
    body?: Record<string, unknown>,
  ): Promise<{ data?: unknown }> {
    const key = this.options.apiKey;
    if (!key) {
      throw new Error("TELNYX_API_KEY is not configured.");
    }
    const fetchImpl = this.options.fetchImpl ?? fetch;
    const response = await fetchImpl(`https://api.telnyx.com${path}`, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: method === "GET" || method === "DELETE" ? undefined : JSON.stringify(body ?? {}),
    });
    if (!response.ok) {
      await response.text().catch(() => undefined);
      throw new Error(`Telnyx ${method} ${path} failed (${response.status}).`);
    }
    if (response.status === 204) return {};
    return (await response.json()) as { data?: unknown };
  }
}
