import { NextRequest, NextResponse } from "next/server";
import { retellSettings, startRetellWebCall } from "@ello/core";
import { callTenant, isMemberAccess, requireApiMember } from "@/lib/session";

export async function POST(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json(
      { error: "Retell is not configured." },
      { status: 503 },
    );
  }

  try {
    const call = await startRetellWebCall(callTenant(member), settings);
    return NextResponse.json(call);
  } catch (error) {
    const detail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
    console.error("Retell web call failed:", detail || error);
    const hint = /RETELL_PUBLIC_BASE_URL/i.test(detail)
      ? detail
      : "Could not open a Retell line. Check the server log.";
    return NextResponse.json({ error: hint }, { status: 502 });
  }
}
