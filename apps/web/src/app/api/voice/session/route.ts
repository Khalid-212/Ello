import { NextRequest, NextResponse } from "next/server";
import {
  createCall,
  gatewayWsUrl,
  signVoiceToken,
  voiceSigningSecret,
  type CallLanguage,
} from "@ello/core";
import { callTenant, isMemberAccess, requireApiMember } from "@/lib/session";

export async function POST(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      language?: CallLanguage;
    };
    const language = body.language === "am" ? "am" : "en";
    const tenant = callTenant(member);
    const call = await createCall(tenant, {
      source: "WEB_TEST",
      summary: language === "am" ? "Amharic web call" : "English web call",
      aiProvider: "gemini",
    });
    if (!call) {
      return NextResponse.json(
        { error: "Unable to start call" },
        { status: 500 },
      );
    }

    const token = signVoiceToken(
      {
        callId: call.id,
        businessId: tenant.businessId,
        source: "WEB_TEST",
        language,
      },
      voiceSigningSecret(process.env),
    );

    return NextResponse.json({
      callId: call.id,
      language,
      wsUrl: gatewayWsUrl(token, process.env),
    });
  } catch (error) {
    console.error("Voice session error:", error);
    return NextResponse.json(
      { error: "Unable to start a live voice session" },
      { status: 500 },
    );
  }
}
