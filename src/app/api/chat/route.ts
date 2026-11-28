import { NextRequest, NextResponse } from "next/server";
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
import { receptionistSystemPrompt } from "@/lib/receptionist-prompt";

export async function POST(request: NextRequest) {
  try {
    const { message, history = [], language = "en" } = await request.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 },
      );
    }

    const contents: Content[] = [
      ...(history as Content[]),
      { role: "user", parts: [{ text: message }] },
    ];

    for (let round = 0; round < 4; round += 1) {
      const response = await gemini.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents,
        config: {
          systemInstruction: receptionistSystemPrompt(
            language === "am" ? "am" : "en",
          ),
          tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const functionCalls = parts.filter((part) => part.functionCall);
      if (functionCalls.length === 0) {
        return NextResponse.json({
          reply: response.text ?? "I'm sorry, could you repeat that?",
        });
      }

      contents.push({ role: "model", parts });
      const functionResponseParts: Part[] = [];
      for (const part of functionCalls) {
        const call = part.functionCall;
        if (!call?.name) continue;
        const result = await executeAgentTool(
          call.name,
          (call.args ?? {}) as Record<string, unknown>,
          {},
        );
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

    return NextResponse.json({
      reply: "Sorry — I could not finish that request.",
    });
  } catch (error) {
    console.error("Ello API error:", error);

    return NextResponse.json(
      { error: "Unable to process your message" },
      { status: 500 },
    );
  }
}
