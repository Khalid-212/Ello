import { NextRequest, NextResponse } from "next/server";
import {
  allowPublicCallStart,
  clientIpFromHeaders,
  retellSettings,
  startPublicWebCall,
} from "@ello/core";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  if (!allowPublicCallStart(clientIpFromHeaders(request.headers))) {
    return NextResponse.json(
      { error: "Too many calls from this network. Try again later." },
      { status: 429 },
    );
  }

  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json(
      { error: "Retell is not configured." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  try {
    const call = await startPublicWebCall(slug, settings);
    if (!call) {
      return NextResponse.json(
        { error: "This line is not available." },
        { status: 404 },
      );
    }
    return NextResponse.json(call);
  } catch (error) {
    const detail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
    console.error("Public Retell web call failed:", detail || error);
    const hint = /RETELL_PUBLIC_BASE_URL/i.test(detail)
      ? detail
      : "Could not open a Retell line. Check the server log.";
    return NextResponse.json({ error: hint }, { status: 502 });
  }
}
