import { NextRequest, NextResponse } from "next/server";
import { routeInboundCall } from "@ello/core";
import { FakeTelephonyProvider } from "@ello/telephony";

export const instant = false;

function fakeEnabled() {
  return (
    process.env.TELEPHONY_FAKE === "1" && process.env.NODE_ENV !== "production"
  );
}

export async function POST(request: NextRequest) {
  if (!fakeEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    fromE164?: string;
    toE164?: string;
    forwardedFromE164?: string;
    providerCallId?: string;
  };

  const fake = new FakeTelephonyProvider();
  const event = fake.parseInboundEvent(
    JSON.stringify({
      providerCallId: body.providerCallId ?? `fake-${Date.now()}`,
      fromE164: body.fromE164 ?? "+15125550999",
      toE164: body.toE164 ?? "+15125550142",
      forwardedFromE164: body.forwardedFromE164,
      eventType: "call.initiated",
    }),
  );
  if (!event) {
    return NextResponse.json({ error: "Invalid fake inbound" }, { status: 400 });
  }

  const routed = await routeInboundCall(event);
  if (routed.action === "reject") {
    return NextResponse.json(
      { ok: false, reason: routed.reason, message: routed.message },
      { status: 409 },
    );
  }

  return NextResponse.json({
    ok: true,
    callId: routed.callId,
    streamUrl: routed.streamUrl,
  });
}
