import { NextRequest, NextResponse } from "next/server";
import {
  currentAgentConfig,
  getBusinessForTenant,
  listRetellVoices,
  retellSettings,
  setAgentVoice,
} from "@ello/core";
import { canEditBusiness } from "@ello/core";
import { isMemberAccess, requireApiMember } from "@/lib/session";

export async function GET(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json({ error: "Retell is not configured." }, { status: 503 });
  }

  try {
    const business = await getBusinessForTenant(member.ctx);
    const agent = business ? currentAgentConfig(business) : null;
    const voices = await listRetellVoices(settings);
    return NextResponse.json({
      voices,
      selectedVoiceId: agent?.voice?.trim() || settings.voiceId,
    });
  } catch (error) {
    console.error("List Retell voices failed:", error);
    return NextResponse.json({ error: "Could not list voices." }, { status: 502 });
  }
}

export async function PATCH(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;
  if (!canEditBusiness(member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json({ error: "Retell is not configured." }, { status: 503 });
  }

  const body = (await request.json()) as { voiceId?: string };
  if (!body.voiceId?.trim()) {
    return NextResponse.json({ error: "voiceId is required" }, { status: 400 });
  }

  try {
    await setAgentVoice(member.ctx, body.voiceId, settings);
    return NextResponse.json({ ok: true, voiceId: body.voiceId.trim() });
  } catch (error) {
    console.error("Set Retell voice failed:", error);
    return NextResponse.json({ error: "Could not update voice." }, { status: 502 });
  }
}
