import {
  executeAgentTool,
  toolDeclarationsForTenant,
  TOOL_TIMEOUT_MS,
} from "./agent-tools";
import { currentAgentConfig, getBusinessForTenant } from "./business";
import {
  appendCallEvent,
  applyCallOutcome,
  endCall,
  getCall,
  recordCallUsage,
  type CallOutcomeName,
} from "./calls";
import {
  createFollowUp,
  enqueueStaffNotification,
} from "./follow-up";
import { receptionistSystemPrompt, type CallLanguage } from "./receptionist-prompt";
import type { TenantContext } from "./tenancy";
import type {
  RealtimeSession,
  RealtimeVoiceProvider,
} from "./voice-provider";

export const BARGE_IN_MS = 300;
export const PROVIDER_SILENCE_MS = 5_000;
export const FALLBACK_LINE =
  "I'm sorry, I'm having trouble on this line. I've taken a message for the team to call you back.";

export type CallClientSink = {
  sendAudio: (pcm16Base64: string) => void;
  sendTranscript: (event: {
    role: "caller" | "assistant";
    text: string;
    finished?: boolean;
    interim?: boolean;
  }) => void;
  sendInterrupted: () => void;
  sendStatus: (status: string) => void;
  sendEnded: (outcome: string, summary?: string | null) => void;
  sendError: (message: string) => void;
  sendReady?: (callId: string) => void;
};

export type CallSessionHooks = {
  fallbackAudio?: () => Promise<string | null>;
  now?: () => number;
};

export type StartCallSessionInput = {
  tenant: TenantContext;
  callId: string;
  language: CallLanguage;
  provider: RealtimeVoiceProvider;
  sink: CallClientSink;
  bargeInMs?: number;
  silenceMs?: number;
  toolTimeoutMs?: number;
  hooks?: CallSessionHooks;
};

export type ActiveCallSession = {
  callId: string;
  pushCallerAudio: (pcm16Base64: string) => void;
  hangUp: (outcome?: CallOutcomeName, summary?: string) => Promise<void>;
  notifySilence: () => Promise<void>;
  close: () => Promise<void>;
};

function pcmEnergy(base64: string) {
  if (!base64) return 0;
  try {
    const bytes = Buffer.from(base64, "base64");
    if (bytes.length < 4) return 0;
    const samples = new Int16Array(
      bytes.buffer,
      bytes.byteOffset,
      Math.floor(bytes.byteLength / 2),
    );
    let sum = 0;
    const take = Math.min(samples.length, 320);
    for (let i = 0; i < take; i += 1) {
      const norm = samples[i] / 0x8000;
      sum += norm * norm;
    }
    return Math.sqrt(sum / take);
  } catch {
    return 0;
  }
}

export async function startCallSession(
  input: StartCallSessionInput,
): Promise<ActiveCallSession> {
  const call = await getCall(input.tenant, input.callId);
  if (!call) {
    throw new Error("Call not found for this business.");
  }

  const business = await getBusinessForTenant(input.tenant);
  const agent = business ? currentAgentConfig(business) : null;
  const prompt = await receptionistSystemPrompt(input.language, input.tenant);
  const tools = await toolDeclarationsForTenant(input.tenant);
  const now = input.hooks?.now ?? Date.now;
  const bargeInMs = input.bargeInMs ?? BARGE_IN_MS;
  const silenceMs = input.silenceMs ?? PROVIDER_SILENCE_MS;
  const startedAt = now();

  let realtime: RealtimeSession | null = null;
  let closed = false;
  let speaking = false;
  let bargeTimer: ReturnType<typeof setTimeout> | null = null;
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingEnd = false;
  let inputAudioSeconds = 0;
  let outputAudioSeconds = 0;

  const clearTimer = (timer: ReturnType<typeof setTimeout> | null) => {
    if (timer) clearTimeout(timer);
  };

  const armSilence = () => {
    clearTimer(silenceTimer);
    silenceTimer = setTimeout(() => {
      void handleSilence();
    }, silenceMs);
  };

  const persistTranscript = async (
    role: "caller" | "assistant",
    text: string,
  ) => {
    const clean = text.trim();
    if (!clean) return;
    await appendCallEvent(input.tenant, {
      callId: input.callId,
      type: "TRANSCRIPT",
      role,
      payload: { text: clean },
    });
  };

  const finish = async (
    outcome: CallOutcomeName,
    summary?: string,
    options: { playFallback?: boolean } = {},
  ) => {
    if (closed) return;
    closed = true;
    clearTimer(bargeTimer);
    clearTimer(silenceTimer);
    pendingEnd = false;

    if (options.playFallback) {
      const audio = input.hooks?.fallbackAudio
        ? await input.hooks.fallbackAudio()
        : null;
      if (audio) input.sink.sendAudio(audio);
      input.sink.sendTranscript({
        role: "assistant",
        text: FALLBACK_LINE,
        finished: true,
      });
      await persistTranscript("assistant", FALLBACK_LINE);
      const followUp = await createFollowUp(input.tenant, {
        reason: FALLBACK_LINE,
        callId: input.callId,
      });
      if (followUp) await enqueueStaffNotification(input.tenant, followUp.id);
    }

    try {
      realtime?.close();
    } catch {
      // already closed
    }

    const elapsedSeconds = Math.max(1, Math.round((now() - startedAt) / 1000));
    await recordCallUsage(input.tenant, {
      callId: input.callId,
      kind: "AI_INPUT_AUDIO_SECONDS",
      quantity: Math.max(elapsedSeconds, Math.round(inputAudioSeconds)),
    });
    if (outputAudioSeconds > 0) {
      await recordCallUsage(input.tenant, {
        callId: input.callId,
        kind: "AI_OUTPUT_AUDIO_SECONDS",
        quantity: Math.round(outputAudioSeconds),
      });
    }

    const ended = await endCall(input.tenant, {
      callId: input.callId,
      outcome,
      summary,
    });
    input.sink.sendEnded(ended?.outcome ?? outcome, ended?.summary ?? summary);
  };

  const handleSilence = async () => {
    if (closed || speaking) return;
    await finish("FAILED", "Provider silent after caller stopped speaking", {
      playFallback: true,
    });
  };

  realtime = await input.provider.connect(
    {
      systemPrompt: prompt,
      tools,
      voiceName: agent?.voice || "Aoede",
      language: input.language,
      model: agent?.aiModel || undefined,
    },
    {
      onSetupComplete: () => {
        input.sink.sendReady?.(input.callId);
        input.sink.sendStatus("Line open");
        realtime?.sendGreetingNudge();
      },
      onAudio: (pcm) => {
        if (closed) return;
        speaking = true;
        clearTimer(silenceTimer);
        outputAudioSeconds += 0.02;
        input.sink.sendAudio(pcm);
        input.sink.sendStatus("Ello speaking");
      },
      onToolCall: (callRequest) => {
        void (async () => {
          input.sink.sendStatus(
            callRequest.name === "end_call"
              ? "Wrapping up…"
              : "Checking desk systems…",
          );
          const result = await executeAgentTool(
            callRequest.name,
            callRequest.args,
            {
              tenant: input.tenant,
              callId: input.callId,
              timeoutMs: input.toolTimeoutMs ?? TOOL_TIMEOUT_MS,
            },
          );
          realtime?.sendToolResult(
            callRequest.id,
            callRequest.name,
            result,
          );
          if (
            callRequest.name === "end_call" ||
            ("shouldEndCall" in result && result.shouldEndCall === true)
          ) {
            pendingEnd = true;
          }
        })();
      },
      onTranscript: (event) => {
        if (closed) return;
        input.sink.sendTranscript(event);
        if (event.finished && event.text.trim()) {
          void persistTranscript(
            event.role === "assistant" ? "assistant" : "caller",
            event.text,
          );
        }
      },
      onInterrupted: () => {
        speaking = false;
        input.sink.sendInterrupted();
        input.sink.sendStatus("Caller speaking");
      },
      onTurnComplete: () => {
        speaking = false;
        input.sink.sendStatus("Listening");
        if (pendingEnd) {
          pendingEnd = false;
          void finish(
            "INFO",
            "Ello ended the call after the conversation finished",
          );
        }
      },
      onError: (error) => {
        input.sink.sendError(error.message);
        void finish("FAILED", error.message, { playFallback: true });
      },
      onClose: () => {
        if (closed) return;
        if (pendingEnd) {
          pendingEnd = false;
          void finish(
            "INFO",
            "Ello ended the call after the conversation finished",
          );
          return;
        }
        void finish("ABANDONED", "Live session closed");
      },
    },
  );

  await appendCallEvent(input.tenant, {
    callId: input.callId,
    type: "STATE",
    role: "system",
    payload: {
      state: "connected",
      provider: agent?.aiProvider ?? "gemini",
      language: input.language,
    },
  });

  return {
    callId: input.callId,
    pushCallerAudio: (pcm) => {
      if (closed) return;
      inputAudioSeconds += 0.02;
      const energy = pcmEnergy(pcm);
      if (speaking && energy > 0.008) {
        clearTimer(bargeTimer);
        bargeTimer = setTimeout(() => {
          speaking = false;
          realtime?.interrupt();
          input.sink.sendInterrupted();
        }, bargeInMs);
      }
      if (energy > 0.006) {
        armSilence();
      }
      realtime?.sendAudio(pcm);
    },
    hangUp: async (outcome = "ABANDONED", summary) => {
      await finish(
        outcome,
        summary ??
          (outcome === "INFO"
            ? "Ello ended the call after the conversation finished"
            : "Caller hung up"),
      );
    },
    notifySilence: async () => {
      await handleSilence();
    },
    close: async () => {
      await finish("ABANDONED", "Caller hung up");
    },
  };
}
