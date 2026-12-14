import { NextRequest, NextResponse } from "next/server";
import {
  handleRetellWebhook,
  retellSettings,
  verifyRetellSignature,
  type RetellCallPayload,
} from "@ello/core";

export const instant = false;

export async function POST(request: NextRequest) {
  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json({ error: "Retell is not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-retell-signature");
  const signed = await verifyRetellSignature(
    rawBody,
    settings.webhookApiKey,
    signature,
  );
  if (!signed) {
    console.error(
      "[ello-operator] retell webhook signature rejected",
      signature ? "(header present — use the API key with the webhook badge)" : "(missing X-Retell-Signature)",
    );
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: { event?: unknown; call?: RetellCallPayload };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  if (typeof body.event !== "string" || !body.call) {
    return new NextResponse(null, { status: 204 });
  }

  try {
    const result = await handleRetellWebhook({ event: body.event, call: body.call });
    if (!result.handled) {
      console.error(
        `[ello-operator] retell ${body.event} for unknown agent ${body.call.agent_id}`,
      );
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Retell webhook failed:", error);
    return NextResponse.json({ error: "webhook failed" }, { status: 500 });
  }
}
