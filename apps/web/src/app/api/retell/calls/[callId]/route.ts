import { NextRequest, NextResponse } from "next/server";
import { getRetellCallLive } from "@ello/core";
import { isMemberAccess, requireApiMember } from "@/lib/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ callId: string }> },
) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  const { callId } = await context.params;
  const call = await getRetellCallLive(member.ctx, callId);
  if (!call) {
    return NextResponse.json({ error: "Call not found" }, { status: 404 });
  }
  return NextResponse.json(call, { headers: { "cache-control": "no-store" } });
}
