import { NextRequest, NextResponse } from "next/server";
import { createCall, endCall, type CallLanguage } from "@ello/core";
import { callTenant, isMemberAccess, requireApiMember } from "@/lib/session";

export async function POST(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      language?: CallLanguage;
    };

    const language = body.language === "am" ? "am" : "en";
    const call = await createCall(callTenant(member), {
      source: "WEB_TEST",
      summary: language === "am" ? "Amharic web call" : "English web call",
    });
    if (!call) {
      return NextResponse.json(
        { error: "Unable to start call" },
        { status: 500 },
      );
    }

    return NextResponse.json({ callId: call.id, language });
  } catch (error) {
    console.error("Start call error:", error);
    return NextResponse.json(
      { error: "Unable to start call" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  try {
    const body = (await request.json()) as {
      callId?: string;
      outcome?: "INFO" | "BOOKED" | "ABANDONED" | "FAILED" | "MESSAGE_TAKEN";
      summary?: string;
    };

    if (!body.callId) {
      return NextResponse.json({ error: "callId is required" }, { status: 400 });
    }

    const call = await endCall(member.ctx, {
      callId: body.callId,
      outcome: body.outcome,
      summary: body.summary,
    });
    if (!call) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    return NextResponse.json({ call });
  } catch (error) {
    console.error("End call error:", error);
    return NextResponse.json(
      { error: "Unable to end call" },
      { status: 500 },
    );
  }
}
