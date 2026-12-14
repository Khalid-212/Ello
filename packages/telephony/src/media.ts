import type { MediaFrame } from "./types";

export function parseTelnyxMediaFrame(raw: string): MediaFrame {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { type: "ignored" };
  }
  const event = parsed.event;
  if (event === "connected") return { type: "connected" };
  if (event === "start") {
    const start = parsed.start as { call_control_id?: string } | undefined;
    return { type: "start", providerCallId: start?.call_control_id };
  }
  if (event === "stop" || event === "closed") return { type: "stop" };
  if (event === "media") {
    const media = parsed.media as
      | { payload?: string; track?: string }
      | undefined;
    if (!media?.payload) return { type: "ignored" };
    if (media.track === "outbound") return { type: "ignored" };
    return {
      type: "media",
      payloadBase64: media.payload,
      track: media.track,
    };
  }
  return { type: "ignored" };
}

export function buildTelnyxMediaFrame(ulawBase64: string) {
  return JSON.stringify({
    event: "media",
    media: { payload: ulawBase64 },
  });
}
