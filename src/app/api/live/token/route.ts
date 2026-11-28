import { GoogleGenAI, Modality } from "@google/genai";
import { AGENT_TOOL_DECLARATIONS } from "@/lib/agent-tools";
import {
  LIVE_MODEL,
  receptionistSystemPrompt,
  type CallLanguage,
} from "@/lib/receptionist-prompt";

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY is not configured" },
      { status: 500 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      language?: CallLanguage;
    };
    const language = body.language === "am" ? "am" : "en";

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        liveConnectConstraints: {
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: receptionistSystemPrompt(language),
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Aoede" },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
          },
        },
        // Do not set lockAdditionalFields: [] — older @google/genai builds
        // emit invalid masks like tools.0 and Gemini returns 400.
      },
    });

    if (!token.name) {
      return Response.json(
        { error: "Failed to create live session token" },
        { status: 500 },
      );
    }

    return Response.json({
      token: token.name,
      model: LIVE_MODEL,
      language,
      expireTime: token.expireTime ?? expireTime,
    });
  } catch (error) {
    console.error("Live token error:", error);
    return Response.json(
      { error: "Unable to start a live voice session" },
      { status: 500 },
    );
  }
}
