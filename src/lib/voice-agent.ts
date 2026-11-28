import {
  createPartFromFunctionResponse,
  type Content,
  type Part,
} from "@google/genai";
import {
  AGENT_TOOL_DECLARATIONS,
  executeAgentTool,
} from "@/lib/agent-tools";
import { gemini } from "@/lib/gemini";
import {
  receptionistSystemPrompt,
  type CallLanguage,
} from "@/lib/receptionist-prompt";
import { prisma } from "@/lib/prisma";
import { synthesizeSpeech } from "@/lib/tts";

const CHAT_MODEL = "gemini-3.5-flash-lite";
const MAX_TOOL_ROUNDS = 4;

export type HistoryItem = {
  role: "user" | "model";
  text: string;
};

function historyToContents(history: HistoryItem[]): Content[] {
  return history.map((item) => ({
    role: item.role,
    parts: [{ text: item.text }],
  }));
}

function extractText(parts: Part[] | undefined) {
  if (!parts) return "";
  return parts
    .map((part) => part.text ?? "")
    .join("")
    .trim();
}

export async function runVoiceTurn(params: {
  callId: string;
  language: CallLanguage;
  history: HistoryItem[];
  userText?: string;
  audioBase64?: string;
  audioMimeType?: string;
}) {
  const userParts: Part[] = [];

  if (params.audioBase64) {
    userParts.push({
      inlineData: {
        mimeType: params.audioMimeType ?? "audio/webm",
        data: params.audioBase64,
      },
    });
    userParts.push({
      text:
        params.language === "am"
          ? "Transcribe the caller audio and continue the phone call in Amharic. Use tools for facts and bookings."
          : "Transcribe the caller audio and continue the phone call in British English. Use tools for facts and bookings.",
    });
  } else if (params.userText?.trim()) {
    userParts.push({ text: params.userText.trim() });
  } else {
    throw new Error("Either audio or text is required");
  }

  const contents: Content[] = [
    ...historyToContents(params.history),
    { role: "user", parts: userParts },
  ];

  let finalText = "";
  let heardText = params.userText?.trim() ?? "";
  let booked = false;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await gemini.models.generateContent({
      model: CHAT_MODEL,
      contents,
      config: {
        systemInstruction: receptionistSystemPrompt(params.language),
        tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
      },
    });

    const candidate = response.candidates?.[0]?.content;
    const parts = candidate?.parts ?? [];
    const functionCalls = parts.filter((part) => part.functionCall);

    if (!heardText) {
      // Best-effort: model sometimes echoes transcription in text before tools.
      heardText = extractText(parts);
    }

    if (functionCalls.length === 0) {
      finalText = extractText(parts) || response.text?.trim() || "";
      break;
    }

    contents.push({ role: "model", parts });

    const functionResponseParts: Part[] = [];
    for (const part of functionCalls) {
      const call = part.functionCall;
      if (!call?.name) continue;
      const args = (call.args ?? {}) as Record<string, unknown>;
      const result = await executeAgentTool(call.name, args, {
        callId: params.callId,
      });
      if (call.name === "create_booking" && (result as { ok?: boolean }).ok) {
        booked = true;
      }
      functionResponseParts.push(
        createPartFromFunctionResponse(
          call.id ?? call.name,
          call.name,
          result as Record<string, unknown>,
        ),
      );
    }

    contents.push({ role: "user", parts: functionResponseParts });
  }

  if (!finalText) {
    finalText =
      params.language === "am"
        ? "ይቅርታ፣ እንደገና ይድገሙልኝ?"
        : "Sorry — could you say that again?";
  }

  await prisma.callTurn.createMany({
    data: [
      {
        callId: params.callId,
        role: "caller",
        text: heardText || "[audio]",
      },
      {
        callId: params.callId,
        role: "ello",
        text: finalText,
      },
    ],
  });

  const existingCall = await prisma.call.findUnique({
    where: { id: params.callId },
    select: { outcome: true },
  });

  // Never downgrade a BOOKED call when later turns are just chit-chat.
  if (existingCall?.outcome !== "BOOKED") {
    await prisma.call.update({
      where: { id: params.callId },
      data: {
        outcome: booked ? "BOOKED" : "IN_PROGRESS",
        summary: finalText.slice(0, 280),
      },
    });
  }

  const audio = await synthesizeSpeech({
    text: finalText,
    language: params.language,
  });

  return {
    reply: finalText,
    heardText: heardText || null,
    audio,
    booked,
  };
}
