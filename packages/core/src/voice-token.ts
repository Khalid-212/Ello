import { createHmac, timingSafeEqual } from "node:crypto";
import type { CallLanguage } from "./receptionist-prompt";

export type VoiceCallTokenPayload = {
  callId: string;
  businessId: string;
  source: "WEB_TEST" | "PHONE";
  language: CallLanguage;
  exp: number;
};

export function voiceSigningSecret(env: NodeJS.ProcessEnv = process.env) {
  const secret = env.VOICE_GATEWAY_SECRET || env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "VOICE_GATEWAY_SECRET or BETTER_AUTH_SECRET must be at least 32 characters.",
    );
  }
  return secret;
}

export const PHONE_TOKEN_TTL_SECONDS = 60;
export const WEB_TOKEN_TTL_SECONDS = 300;

export function signVoiceToken(
  payload: Omit<VoiceCallTokenPayload, "exp">,
  secret: string,
  ttlSeconds = payload.source === "PHONE"
    ? PHONE_TOKEN_TTL_SECONDS
    : WEB_TOKEN_TTL_SECONDS,
) {
  const body: VoiceCallTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyVoiceToken(
  token: string,
  secret: string,
): VoiceCallTokenPayload | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const expected = createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(signature, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<VoiceCallTokenPayload>;
    if (
      typeof parsed.callId !== "string" ||
      typeof parsed.businessId !== "string" ||
      (parsed.source !== "WEB_TEST" && parsed.source !== "PHONE") ||
      (parsed.language !== "en" && parsed.language !== "am") ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      callId: parsed.callId,
      businessId: parsed.businessId,
      source: parsed.source,
      language: parsed.language,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function gatewayHttpUrl(env: NodeJS.ProcessEnv = process.env) {
  return (env.VOICE_GATEWAY_URL || "http://127.0.0.1:8787").replace(/\/$/, "");
}

export function gatewayWsUrl(token: string, env: NodeJS.ProcessEnv = process.env) {
  const http = gatewayHttpUrl(env);
  const ws = http.replace(/^http/i, "ws");
  return `${ws}/call?token=${encodeURIComponent(token)}`;
}

export function gatewayTelephonyWsUrl(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const publicUrl = env.VOICE_PUBLIC_WS_URL?.replace(/\/$/, "");
  const base = publicUrl
    ? publicUrl.replace(/^http/i, "ws")
    : gatewayHttpUrl(env).replace(/^http/i, "ws");
  return `${base}/telephony?token=${encodeURIComponent(token)}`;
}
