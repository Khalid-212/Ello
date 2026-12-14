import { NextRequest, NextResponse } from "next/server";
import { routeInboundCall } from "@ello/core";
import { createTelephonyProviderFromEnv } from "@ello/telephony";

export const instant = false;

function webhookHeaders(request: NextRequest) {
  return {
    signature:
      request.headers.get("telnyx-signature-ed25519") ??
      request.headers.get("x-ello-signature"),
    timestamp:
      request.headers.get("telnyx-timestamp") ??
      request.headers.get("x-ello-timestamp"),
  };
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const provider = createTelephonyProviderFromEnv();
  const headers = webhookHeaders(request);

  if (!provider.verifyWebhook({ rawBody, headers })) {
    console.error("[ello-operator] telephony webhook signature rejected");
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const event = provider.parseInboundEvent(rawBody);
  if (!event) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const routed = await routeInboundCall(event);
    if (routed.action === "reject") {
      await provider.speakAndHangup({
        providerCallId: event.providerCallId,
        text: routed.message,
      });
      return NextResponse.json({ ok: true, action: "reject", reason: routed.reason });
    }

    if (routed.alreadyClaimed) {
      return NextResponse.json({
        ok: true,
        action: "stream",
        callId: routed.callId,
      });
    }

    await provider.answerAndStream({
      providerCallId: event.providerCallId,
      streamUrl: routed.streamUrl,
    });
    return NextResponse.json({ ok: true, action: "stream", callId: routed.callId });
  } catch (error) {
    console.error("Telephony inbound failed:", error);
    return NextResponse.json({ error: "Unable to handle inbound call" }, { status: 500 });
  }
}
