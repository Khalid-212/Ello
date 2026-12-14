import type { FunctionDeclaration } from "@google/genai";
import type { CallLanguage } from "./receptionist-prompt";

export type RealtimeToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
};

export type RealtimeTranscript = {
  role: "caller" | "assistant";
  text: string;
  finished?: boolean;
  interim?: boolean;
};

export type RealtimeConnectConfig = {
  systemPrompt: string;
  tools: FunctionDeclaration[];
  voiceName: string;
  language: CallLanguage;
  model?: string;
};

export type RealtimeSessionHandlers = {
  onSetupComplete: () => void;
  onAudio: (pcm16Base64: string) => void;
  onToolCall: (call: RealtimeToolCall) => void;
  onTranscript: (event: RealtimeTranscript) => void;
  onInterrupted: () => void;
  onTurnComplete: () => void;
  onError: (error: Error) => void;
  onClose: () => void;
};

export type RealtimeSession = {
  sendAudio: (pcm16Base64: string) => void;
  sendToolResult: (
    id: string,
    name: string,
    result: Record<string, unknown>,
  ) => void;
  sendGreetingNudge: () => void;
  interrupt: () => void;
  close: () => void;
};

export type RealtimeVoiceProvider = {
  connect: (
    config: RealtimeConnectConfig,
    handlers: RealtimeSessionHandlers,
  ) => Promise<RealtimeSession>;
};

export type FakeScriptStep =
  | { type: "tool"; name: string; args?: Record<string, unknown>; id?: string }
  | { type: "transcript"; role: "caller" | "assistant"; text: string }
  | { type: "audio"; data?: string }
  | { type: "interrupt" }
  | { type: "turnComplete" }
  | { type: "error"; message: string }
  | { type: "close" };

export class FakeVoiceProvider implements RealtimeVoiceProvider {
  readonly receivedAudio: string[] = [];
  readonly toolResults: Array<{
    id: string;
    name: string;
    result: Record<string, unknown>;
  }> = [];
  interrupted = 0;
  closed = false;
  lastConfig: RealtimeConnectConfig | null = null;

  private pendingResults = new Map<
    string,
    (result: Record<string, unknown>) => void
  >();
  private handlers: RealtimeSessionHandlers | null = null;

  constructor(
    private readonly steps: FakeScriptStep[] = [],
    private readonly options: { holdOpen?: boolean } = {},
  ) {}

  async connect(
    config: RealtimeConnectConfig,
    handlers: RealtimeSessionHandlers,
  ): Promise<RealtimeSession> {
    this.lastConfig = config;
    this.handlers = handlers;
    const session: RealtimeSession = {
      sendAudio: (pcm) => {
        this.receivedAudio.push(pcm);
      },
      sendToolResult: (id, name, result) => {
        this.toolResults.push({ id, name, result });
        this.pendingResults.get(id)?.(result);
        this.pendingResults.delete(id);
      },
      sendGreetingNudge: () => undefined,
      interrupt: () => {
        this.interrupted += 1;
      },
      close: () => {
        this.closed = true;
        handlers.onClose();
      },
    };

    queueMicrotask(() => {
      handlers.onSetupComplete();
      void this.runScript(handlers);
    });

    return session;
  }

  /** Drive extra steps after connect (barge-in / silence tests). */
  emit(step: FakeScriptStep) {
    if (!this.handlers) return;
    this.applyStep(this.handlers, step);
  }

  private async runScript(handlers: RealtimeSessionHandlers) {
    for (const step of this.steps) {
      if (this.closed) return;
      if (step.type === "tool") {
        const id = step.id ?? `fake-${step.name}-${this.toolResults.length}`;
        const waited = new Promise<Record<string, unknown>>((resolve) => {
          this.pendingResults.set(id, resolve);
        });
        handlers.onToolCall({
          id,
          name: step.name,
          args: step.args ?? {},
        });
        await waited;
        continue;
      }
      this.applyStep(handlers, step);
    }
    if (!this.options.holdOpen && !this.closed) {
      handlers.onClose();
      this.closed = true;
    }
  }

  private applyStep(handlers: RealtimeSessionHandlers, step: FakeScriptStep) {
    switch (step.type) {
      case "transcript":
        handlers.onTranscript({
          role: step.role,
          text: step.text,
          finished: true,
        });
        break;
      case "audio":
        handlers.onAudio(step.data ?? "");
        break;
      case "interrupt":
        handlers.onInterrupted();
        break;
      case "turnComplete":
        handlers.onTurnComplete();
        break;
      case "error":
        handlers.onError(new Error(step.message));
        break;
      case "close":
        this.closed = true;
        handlers.onClose();
        break;
      default:
        break;
    }
  }
}
