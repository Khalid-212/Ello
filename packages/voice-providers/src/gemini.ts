import {
  GoogleGenAI,
  Modality,
  ActivityHandling,
  EndSensitivity,
  StartSensitivity,
  TurnCoverage,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import {
  LIVE_MODEL,
  type CallLanguage,
  type RealtimeConnectConfig,
  type RealtimeSession,
  type RealtimeSessionHandlers,
  type RealtimeVoiceProvider,
} from "@ello/core";

const GREETING_NUDGE_EN =
  "The phone line just connected. Give one short spoken greeting to the caller, then wait.";
const GREETING_NUDGE_AM =
  "መስመሩ ተከፍቷል። አጭር ሰላምታ ስጥ ብለህ ለደዋዩ ብቻ ውጣ፣ ከዚያ ጠብቅ።";

export class GeminiLiveProvider implements RealtimeVoiceProvider {
  constructor(private readonly apiKey: string) {}

  async connect(
    config: RealtimeConnectConfig,
    handlers: RealtimeSessionHandlers,
  ): Promise<RealtimeSession> {
    const ai = new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const pending: LiveServerMessage[] = [];
    let active: Session | null = null;
    let setupDone = false;
    let closed = false;

    const deliver = (session: Session, message: LiveServerMessage) => {
      if (closed) return;
      handleGeminiMessage(message, handlers, () => {
        setupDone = true;
      });
      if (message.goAway) {
        handlers.onError(new Error("Live session is ending"));
      }
    };

    const session = await ai.live.connect({
      model: config.model || LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: config.systemPrompt,
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: config.voiceName || "Aoede" },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: [{ functionDeclarations: config.tools }],
        // Defaults are ~800ms silence + LOW end-of-speech sensitivity, which
        // feels like a 1–2s hang after the caller stops talking. HIGH start
        // sensitivity picks up quieter mics; 500ms silence stays in Google's
        // recommended band without chopping mid-sentence pauses.
        realtimeInputConfig: {
          automaticActivityDetection: {
            disabled: false,
            startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
            prefixPaddingMs: 40,
            silenceDurationMs: 500,
          },
          activityHandling: ActivityHandling.START_OF_ACTIVITY_INTERRUPTS,
          turnCoverage: TurnCoverage.TURN_INCLUDES_ONLY_ACTIVITY,
        },
      },
      callbacks: {
        onopen: () => undefined,
        onmessage: (message) => {
          if (!active) {
            pending.push(message);
            return;
          }
          deliver(active, message);
        },
        onerror: (event) => {
          const message =
            event instanceof Error
              ? event.message
              : "The live audio line dropped.";
          handlers.onError(new Error(message));
        },
        onclose: () => {
          if (!closed) handlers.onClose();
        },
      },
    });

    active = session;
    for (const message of pending) {
      deliver(session, message);
    }

    return {
      sendAudio: (pcm16Base64) => {
        session.sendRealtimeInput({
          audio: {
            data: pcm16Base64,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      },
      sendToolResult: (id, name, result) => {
        session.sendToolResponse({
          functionResponses: [{ id, name, response: result }],
        });
      },
      sendGreetingNudge: () => {
        if (!setupDone) return;
        session.sendClientContent({
          turns: [
            {
              role: "user",
              parts: [
                {
                  text:
                    config.language === "am"
                      ? GREETING_NUDGE_AM
                      : GREETING_NUDGE_EN,
                },
              ],
            },
          ],
          turnComplete: true,
        });
      },
      interrupt: () => undefined,
      close: () => {
        closed = true;
        try {
          session.close();
        } catch {
          // already closed
        }
      },
    };
  }

  async synthesizeFallback(
    text: string,
    language: CallLanguage,
  ): Promise<string | null> {
    const spoken = text.trim();
    if (!spoken) return null;
    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      const response = await ai.models.generateContent({
        model:
          language === "am"
            ? "gemini-3.8-flash-tts"
            : "gemini-3.8-flash-lite-tts",
        contents: spoken,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: language === "am" ? "Kore" : "Aoede",
              },
            },
          },
        },
      });
      const inline = response.candidates?.[0]?.content?.parts?.find(
        (part) => part.inlineData?.data,
      )?.inlineData;
      return inline?.data ?? null;
    } catch (error) {
      console.error("Fallback TTS failed:", error);
      return null;
    }
  }
}

function handleGeminiMessage(
  message: LiveServerMessage,
  handlers: RealtimeSessionHandlers,
  onSetup: () => void,
) {
  if (message.setupComplete) {
    onSetup();
    handlers.onSetupComplete();
  }

  if (message.serverContent?.interrupted) {
    handlers.onInterrupted();
  }

  const parts = message.serverContent?.modelTurn?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      handlers.onAudio(part.inlineData.data);
    }
  }

  const calls = message.toolCall?.functionCalls;
  if (calls?.length) {
    for (const call of calls) {
      if (!call.name) continue;
      handlers.onToolCall({
        id: call.id ?? `${call.name}-${Date.now()}`,
        name: call.name,
        args: (call.args ?? {}) as Record<string, unknown>,
      });
    }
  }

  const interim = message.serverContent?.interimInputTranscription;
  if (interim?.text) {
    handlers.onTranscript({
      role: "caller",
      text: interim.text,
      interim: true,
      finished: false,
    });
  }

  const input = message.serverContent?.inputTranscription;
  if (input?.text || input?.finished) {
    handlers.onTranscript({
      role: "caller",
      text: input.text ?? "",
      finished: Boolean(input.finished),
    });
  }

  const output = message.serverContent?.outputTranscription;
  if (output?.text || output?.finished) {
    handlers.onTranscript({
      role: "assistant",
      text: output.text ?? "",
      finished: Boolean(output.finished),
    });
  }

  if (message.serverContent?.turnComplete) {
    handlers.onTurnComplete();
  }
}
