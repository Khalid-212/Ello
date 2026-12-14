export type InboundCallEvent = {
  provider: string;
  eventId: string;
  eventType: string;
  providerCallId: string;
  fromE164: string;
  toE164: string;
  forwardedFromE164?: string | null;
};

export type AvailableNumber = {
  e164: string;
  providerNumberId: string;
  locality?: string;
  region?: string;
};

export type PurchasedNumber = {
  e164: string;
  providerNumberId: string;
};

export type StreamStartInput = {
  providerCallId: string;
  streamUrl: string;
};

export type SpeakAndHangupInput = {
  providerCallId: string;
  text: string;
};

export type TelephonyWebhookHeaders = {
  signature: string | null;
  timestamp: string | null;
};

export type MediaFrame =
  | { type: "connected" }
  | { type: "start"; providerCallId?: string }
  | { type: "media"; payloadBase64: string; track?: string }
  | { type: "stop" }
  | { type: "ignored" };

export interface TelephonyProvider {
  readonly name: string;
  verifyWebhook(input: {
    rawBody: string;
    headers: TelephonyWebhookHeaders;
    nowSeconds?: number;
  }): boolean;
  parseInboundEvent(rawBody: string): InboundCallEvent | null;
  answerAndStream(input: StreamStartInput): Promise<void>;
  speakAndHangup(input: SpeakAndHangupInput): Promise<void>;
  hangup(providerCallId: string): Promise<void>;
  searchNumbers(areaCode: string): Promise<AvailableNumber[]>;
  buyNumber(providerNumberId: string): Promise<PurchasedNumber>;
  releaseNumber(providerNumberId: string): Promise<void>;
  parseMediaFrame(raw: string): MediaFrame;
  buildMediaFrame(ulawBase64: string): string;
  verifyMediaConnection?(input: {
    streamUrl: string;
    headers: TelephonyWebhookHeaders;
    nowSeconds?: number;
  }): boolean;
}
