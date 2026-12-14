import { FakeTelephonyProvider } from "./fake";
import { TelnyxTelephonyProvider } from "./telnyx";
import type { TelephonyProvider } from "./types";

export {
  AI_SAMPLE_RATE,
  PHONE_SAMPLE_RATE,
  aiPcm16ToPhoneMulaw,
  mulawToPcm16,
  pcm16ToMulaw,
  phoneMulawToAiPcm16,
  resamplePcm16,
} from "./codec";
export { FakeTelephonyProvider } from "./fake";
export { buildTelnyxMediaFrame, parseTelnyxMediaFrame } from "./media";
export {
  generateEd25519TestKeys,
  signEd25519Payload,
  verifyEd25519Signature,
} from "./signature";
export { TelnyxTelephonyProvider } from "./telnyx";
export type {
  AvailableNumber,
  InboundCallEvent,
  MediaFrame,
  PurchasedNumber,
  SpeakAndHangupInput,
  StreamStartInput,
  TelephonyProvider,
  TelephonyWebhookHeaders,
} from "./types";

export const UNASSIGNED_LINE =
  "We're sorry, this number is not in service. Goodbye.";

export function createTelephonyProviderFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): TelephonyProvider {
  const telnyx = new TelnyxTelephonyProvider({
    apiKey: env.TELNYX_API_KEY,
    publicKey: env.TELNYX_PUBLIC_KEY,
    connectionId: env.TELNYX_CONNECTION_ID,
  });
  if (env.TELNYX_API_KEY && env.TELNYX_PUBLIC_KEY) return telnyx;
  // Never use the local fake adapter in production — unsigned or
  // HMAC-with-default-secret webhooks would be accepted.
  if (env.NODE_ENV === "production") return telnyx;
  return new FakeTelephonyProvider();
}
