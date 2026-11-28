import { NextRequest, NextResponse } from "next/server";
import type { CallLanguage } from "@/lib/receptionist-prompt";
import {
  runVoiceTurn,
  type HistoryItem,
} from "@/lib/voice-agent";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      callId?: string;
      language?: CallLanguage;
      history?: HistoryItem[];
      message?: string;
      audioBase64?: string;
      audioMimeType?: string;
    };

    if (!body.callId) {
      return NextResponse.json({ error: "callId is required" }, { status: 400 });
    }

    if (!body.message && !body.audioBase64) {
      return NextResponse.json(
        { error: "message or audioBase64 is required" },
        { status: 400 },
      );
    }

    const result = await runVoiceTurn({
      callId: body.callId,
      language: body.language === "am" ? "am" : "en",
      history: body.history ?? [],
      userText: body.message,
      audioBase64: body.audioBase64,
      audioMimeType: body.audioMimeType,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Voice turn error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to process voice turn",
      },
      { status: 500 },
    );
  }
}
