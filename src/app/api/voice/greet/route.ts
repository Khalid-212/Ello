import { NextRequest, NextResponse } from "next/server";
import type { CallLanguage } from "@/lib/receptionist-prompt";
import { prisma } from "@/lib/prisma";
import { synthesizeSpeech } from "@/lib/tts";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      callId?: string;
      language?: CallLanguage;
    };

    if (!body.callId) {
      return NextResponse.json({ error: "callId is required" }, { status: 400 });
    }

    const language = body.language === "am" ? "am" : "en";
    const reply =
      language === "am"
        ? "እንኳን ደህና መጡ፣ AutoCare Motors ነው፣ እኔ ኤሎ ነኝ — እንዴት ልርዳዎ?"
        : "AutoCare Motors, Ello speaking — how can I help?";

    await prisma.callTurn.create({
      data: {
        callId: body.callId,
        role: "ello",
        text: reply,
      },
    });

    const audio = await synthesizeSpeech({ text: reply, language });

    return NextResponse.json({ reply, audio });
  } catch (error) {
    console.error("Greet error:", error);
    return NextResponse.json(
      { error: "Unable to generate greeting" },
      { status: 500 },
    );
  }
}
