import { NextRequest, NextResponse } from "next/server";
import {
  retellSettings,
  runRetellTool,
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
      "[ello-operator] retell tool signature rejected",
      signature ? "(header present — use the API key with the webhook badge)" : "(missing X-Retell-Signature)",
    );
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: { name?: unknown; args?: unknown; call?: RetellCallPayload };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  if (typeof body.name !== "string" || !body.call) {
    return NextResponse.json({ error: "name and call are required" }, { status: 400 });
  }

  try {
    const result = await runRetellTool({
      name: body.name,
      args:
        body.args && typeof body.args === "object"
          ? (body.args as Record<string, unknown>)
          : {},
      call: body.call,
    });
    if (!result) {
      return NextResponse.json({ error: "Unknown agent" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("Retell tool failed:", error);
    return NextResponse.json(
      { ok: false, error: "The booking system is unavailable right now." },
      { status: 200 },
    );
  }
}
