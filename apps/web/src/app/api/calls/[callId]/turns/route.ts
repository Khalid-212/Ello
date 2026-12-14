import { NextRequest, NextResponse } from "next/server";
import { appendCallEvent } from "@ello/core";
import { isMemberAccess, requireApiMember } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ callId: string }> },
) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  try {
    const { callId } = await context.params;
    const body = (await request.json()) as {
      role?: string;
      text?: string;
    };

    if (!body.role || !body.text?.trim()) {
      return NextResponse.json(
        { error: "role and text are required" },
        { status: 400 },
      );
    }

    const event = await appendCallEvent(member.ctx, {
      callId,
      type: "TRANSCRIPT",
      role: body.role,
      payload: { text: body.text.trim() },
    });
    if (!event) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    return NextResponse.json({ turn: event, event });
  } catch (error) {
    console.error("Save turn error:", error);
    return NextResponse.json(
      { error: "Unable to save turn" },
      { status: 500 },
    );
  }
}
