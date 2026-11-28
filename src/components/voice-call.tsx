"use client";

import { useEffect, useRef, useState } from "react";
import {
  GoogleGenAI,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import { PcmPlayer, startMicStreamer, type MicStreamer } from "@/lib/audio";
import type { CallLanguage } from "@/lib/receptionist-prompt";

type CallState = "idle" | "connecting" | "live" | "ended" | "error";

type TranscriptLine = {
  id: string;
  role: "caller" | "ello";
  text: string;
  live?: boolean;
};

type HangUpOutcome = "ABANDONED" | "INFO";

/** Merge Live transcription chunks that may be deltas or cumulative. */
function mergeTranscript(prev: string, incoming: string) {
  if (!incoming) return prev;
  if (!prev) return incoming;
  if (incoming === prev) return prev;
  if (incoming.startsWith(prev)) return incoming;
  if (prev.startsWith(incoming)) return prev;

  const prevTrim = prev.trim();
  const nextTrim = incoming.trim();
  // Interim hypothesis vs finalized segment often overlap — keep the fuller one.
  if (nextTrim && prev.includes(nextTrim)) return prev;
  if (prevTrim && incoming.includes(prevTrim)) return incoming;

  return prev + incoming;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function VoiceCall() {
  const [language, setLanguage] = useState<CallLanguage>("en");
  const [callState, setCallState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [statusLine, setStatusLine] = useState("Line ready");
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [level, setLevel] = useState(0);

  const sessionRef = useRef<Session | null>(null);
  const micRef = useRef<MicStreamer | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const timerRef = useRef<number | null>(null);
  const callIdRef = useRef<string | null>(null);
  const sessionGenRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const setupDoneRef = useRef(false);
  const sendAudioRef = useRef<((base64: string) => void) | null>(null);
  const callerLineIdRef = useRef<string | null>(null);
  const elloLineIdRef = useRef<string | null>(null);
  const persistedLineIdsRef = useRef(new Set<string>());
  const pendingHangUpRef = useRef(false);
  const hangUpTimerRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const transcriptScrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      void hangUp(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (callState !== "live") return;
    timerRef.current = window.setInterval(() => {
      setSeconds((value) => value + 1);
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [callState]);

  useEffect(() => {
    const end = transcriptEndRef.current;
    const scroller = transcriptScrollerRef.current;
    if (!end || !scroller) return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
  }, [transcript]);

  function persistTurn(role: "caller" | "ello", text: string, lineId: string) {
    const clean = text.trim();
    if (!clean || !callIdRef.current) return;
    if (persistedLineIdsRef.current.has(lineId)) return;
    persistedLineIdsRef.current.add(lineId);

    void fetch(`/api/calls/${callIdRef.current}/turns`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role, text: clean }),
    });
  }

  function replaceLiveLine(role: "caller" | "ello", text: string) {
    const clean = text.trimStart();
    if (!clean) return;

    const idRef = role === "caller" ? callerLineIdRef : elloLineIdRef;

    setTranscript((current) => {
      const id = idRef.current;
      if (!id) {
        const nextId = `${role}-${Date.now()}-${current.length}`;
        idRef.current = nextId;
        return [
          ...current,
          { id: nextId, role, text: clean, live: true },
        ];
      }

      return current.map((line) =>
        line.id === id ? { ...line, text: clean, live: true } : line,
      );
    });
  }

  function upsertTranscriptLine(
    role: "caller" | "ello",
    chunk: string,
    finished: boolean,
  ) {
    if (!chunk && !finished) return;

    const idRef = role === "caller" ? callerLineIdRef : elloLineIdRef;

    setTranscript((current) => {
      let next = current;
      let id = idRef.current;

      if (!id) {
        if (!chunk.trim() && finished) return current;
        id = `${role}-${Date.now()}-${current.length}`;
        idRef.current = id;
        next = [
          ...current,
          {
            id,
            role,
            text: chunk,
            live: !finished,
          },
        ];
      } else {
        next = current.map((line) => {
          if (line.id !== id) return line;
          return {
            ...line,
            text: mergeTranscript(line.text, chunk),
            live: !finished,
          };
        });
      }

      if (finished && id) {
        const finalLine = next.find((line) => line.id === id);
        idRef.current = null;
        if (finalLine) {
          const trimmed = finalLine.text.trim();
          next = next.map((line) =>
            line.id === id ? { ...line, text: trimmed, live: false } : line,
          );
          if (trimmed) persistTurn(role, trimmed, id);
        }
      }

      return next;
    });
  }

  function finalizeOpenLines() {
    for (const role of ["caller", "ello"] as const) {
      const idRef = role === "caller" ? callerLineIdRef : elloLineIdRef;
      const id = idRef.current;
      if (!id) continue;
      idRef.current = null;
      setTranscript((current) => {
        const line = current.find((item) => item.id === id);
        if (!line) return current;
        const trimmed = line.text.trim();
        if (trimmed) persistTurn(role, trimmed, id);
        return current.map((item) =>
          item.id === id ? { ...item, text: trimmed, live: false } : item,
        );
      });
    }
  }

  function scheduleAgentHangUp() {
    pendingHangUpRef.current = true;
    if (hangUpTimerRef.current) window.clearTimeout(hangUpTimerRef.current);
    // Fallback if turnComplete never arrives after the goodbye.
    hangUpTimerRef.current = window.setTimeout(() => {
      if (!pendingHangUpRef.current) return;
      pendingHangUpRef.current = false;
      void hangUp(true, "INFO");
    }, 6500);
  }

  async function handleToolCalls(
    session: Session,
    message: LiveServerMessage,
  ) {
    const calls = message.toolCall?.functionCalls;
    if (!calls?.length) return;

    const ending = calls.some((call) => call.name === "end_call");
    setStatusLine(
      ending
        ? language === "am"
          ? "ጥሪው እየተቋረጠ ነው…"
          : "Wrapping up…"
        : language === "am"
          ? "መረጃ በመፈለግ ላይ…"
          : "Checking desk systems…",
    );

    const functionResponses = await Promise.all(
      calls.map(async (call) => {
        const response = await fetch("/api/tools/execute", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: call.name,
            args: call.args ?? {},
            callId: callIdRef.current,
          }),
        });
        const payload = (await response.json()) as {
          result?: Record<string, unknown>;
          error?: string;
        };

        return {
          id: call.id,
          name: call.name,
          response: payload.result ?? { ok: false, error: payload.error },
        };
      }),
    );

    session.sendToolResponse({ functionResponses });

    if (ending) {
      scheduleAgentHangUp();
    }
  }

  function handleLiveMessage(
    session: Session,
    message: LiveServerMessage,
    generation: number,
  ) {
    if (generation !== sessionGenRef.current) return;

    if (message.setupComplete && !setupDoneRef.current) {
      setupDoneRef.current = true;
      setStatusLine("Line open");

      session.sendClientContent({
        turns: [
          {
            role: "user",
            parts: [
              {
                text:
                  language === "am"
                    ? "መስመሩ ተከፍቷል። አጭር ሰላምታ ስጥ ብለህ ለደዋዩ ብቻ ውጣ፣ ከዚያ ጠብቅ።"
                    : "The phone line just connected. Give one short spoken greeting to the caller, then wait.",
              },
            ],
          },
        ],
        turnComplete: true,
      });
    }

    if (message.goAway) {
      setError("Live session is ending — answer again.");
      setStatusLine("Line closing");
    }

    if (message.toolCall) {
      void handleToolCalls(session, message);
    }

    if (message.serverContent?.interrupted) {
      playerRef.current?.interrupt();
      // Close Ello's in-progress bubble; caller may keep speaking.
      const elloId = elloLineIdRef.current;
      if (elloId) {
        upsertTranscriptLine("ello", "", true);
      }
      setStatusLine(language === "am" ? "ደዋዩ እያወራ ነው" : "Caller speaking");
    }

    const parts = message.serverContent?.modelTurn?.parts ?? [];
    for (const part of parts) {
      // Only play audio — ignore any stray text the model might emit.
      if (part.inlineData?.data && part.inlineData.mimeType?.includes("audio")) {
        playerRef.current?.enqueueBase64Pcm(part.inlineData.data);
        setStatusLine(language === "am" ? "ኤሎ እያወራ ነው" : "Ello speaking");
        setLevel((value) => Math.min(1, value * 0.6 + 0.4));
      } else if (part.inlineData?.data && !part.inlineData.mimeType) {
        // Live often omits mimeType on PCM chunks.
        playerRef.current?.enqueueBase64Pcm(part.inlineData.data);
        setStatusLine(language === "am" ? "ኤሎ እያወራ ነው" : "Ello speaking");
        setLevel((value) => Math.min(1, value * 0.6 + 0.4));
      }
    }

    // Interim = speculative full hypothesis — replace the live caller bubble.
    const interim = message.serverContent?.interimInputTranscription;
    if (interim?.text) {
      replaceLiveLine("caller", interim.text);
      setStatusLine(language === "am" ? "ደዋዩ እያወራ ነው" : "Caller speaking");
      setLevel((value) => Math.min(1, value * 0.5 + 0.35));
    }

    // Finalized input segments — merge deltas; close bubble on finished.
    const input = message.serverContent?.inputTranscription;
    if (input?.text || input?.finished) {
      upsertTranscriptLine("caller", input.text ?? "", Boolean(input.finished));
      setStatusLine(language === "am" ? "ደዋዩ እያወራ ነው" : "Caller speaking");
      setLevel((value) => Math.min(1, value * 0.5 + 0.35));
    }

    const output = message.serverContent?.outputTranscription;
    if (output?.text || output?.finished) {
      upsertTranscriptLine("ello", output.text ?? "", Boolean(output.finished));
      setStatusLine(language === "am" ? "ኤሎ እያወራ ነው" : "Ello speaking");
    }

    if (message.serverContent?.turnComplete) {
      finalizeOpenLines();
      setStatusLine(language === "am" ? "እያዳመጥኩ ነው" : "Listening");
      setLevel(0.12);

      if (pendingHangUpRef.current) {
        pendingHangUpRef.current = false;
        if (hangUpTimerRef.current) {
          window.clearTimeout(hangUpTimerRef.current);
          hangUpTimerRef.current = null;
        }
        // Let the last audio packets drain briefly before closing.
        window.setTimeout(() => {
          void hangUp(true, "INFO");
        }, 900);
      }
    }
  }

  async function answerCall() {
    const generation = ++sessionGenRef.current;
    intentionalCloseRef.current = false;
    setupDoneRef.current = false;
    pendingHangUpRef.current = false;
    if (hangUpTimerRef.current) {
      window.clearTimeout(hangUpTimerRef.current);
      hangUpTimerRef.current = null;
    }
    setError(null);
    setCallState("connecting");
    setStatusLine(
      language === "am" ? "መስመሩን በማገናኘት ላይ…" : "Connecting to the service desk…",
    );
    setTranscript([]);
    setSeconds(0);
    callerLineIdRef.current = null;
    elloLineIdRef.current = null;
    persistedLineIdsRef.current = new Set();
    sendAudioRef.current = null;

    try {
      const callRes = await fetch("/api/calls", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language }),
      });
      const callPayload = (await callRes.json()) as {
        callId?: string;
        error?: string;
      };
      if (!callRes.ok || !callPayload.callId) {
        throw new Error(callPayload.error ?? "Could not open a call record");
      }
      callIdRef.current = callPayload.callId;

      const player = new PcmPlayer();
      await player.resume();
      if (generation !== sessionGenRef.current) return;
      playerRef.current = player;

      const tokenRes = await fetch("/api/live/token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language }),
      });
      const tokenPayload = (await tokenRes.json()) as {
        token?: string;
        model?: string;
        error?: string;
      };
      if (!tokenRes.ok || !tokenPayload.token || !tokenPayload.model) {
        throw new Error(tokenPayload.error ?? "Could not open a live line");
      }

      const ai = new GoogleGenAI({
        apiKey: tokenPayload.token,
        httpOptions: { apiVersion: "v1alpha" },
      });

      // Locked ephemeral token already has prompt/voice/tools.
      // Passing extra client config here was closing the socket (code 1000).
      // Buffer early messages: Live can fire onmessage before connect() resolves,
      // which would hit the TDZ on `const session = await ...`.
      const pendingMessages: LiveServerMessage[] = [];
      let activeSession: Session | null = null;

      const session = await ai.live.connect({
        model: tokenPayload.model,
        callbacks: {
          onopen: () => {
            if (generation === sessionGenRef.current) {
              setStatusLine("Line open");
            }
          },
          onmessage: (message) => {
            if (!activeSession) {
              pendingMessages.push(message);
              return;
            }
            handleLiveMessage(activeSession, message, generation);
          },
          onerror: (event) => {
            console.error("Live session error:", event);
            if (
              generation === sessionGenRef.current &&
              !intentionalCloseRef.current
            ) {
              setError("The live audio line dropped.");
              setCallState("error");
              setStatusLine("Call failed");
            }
          },
          onclose: (event) => {
            console.warn("Live session closed:", event.code, event.reason);
            if (generation !== sessionGenRef.current) return;
            if (intentionalCloseRef.current) {
              setStatusLine(language === "am" ? "ጥሪው ተቋረጠ" : "Call ended");
              return;
            }
            setStatusLine("Line closed");
            setCallState((current) =>
              current === "connecting" || current === "live" ? "error" : current,
            );
            setError(
              event.reason
                ? `Line closed: ${event.reason}`
                : "The live session closed unexpectedly. Try Answer call again.",
            );
            sendAudioRef.current = null;
          },
        },
      });

      if (generation !== sessionGenRef.current) {
        session.close();
        return;
      }

      activeSession = session;
      sessionRef.current = session;
      for (const message of pendingMessages) {
        handleLiveMessage(session, message, generation);
      }
      pendingMessages.length = 0;

      const mic = await startMicStreamer((base64) => {
        sendAudioRef.current?.(base64);
      });
      if (generation !== sessionGenRef.current) {
        mic.stop();
        session.close();
        return;
      }
      micRef.current = mic;
      sendAudioRef.current = (base64) => {
        session.sendRealtimeInput({
          audio: {
            data: base64,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      };

      setCallState("live");
      setStatusLine(language === "am" ? "እያዳመጥኩ ነው" : "Listening");
    } catch (err) {
      console.error(err);
      if (generation !== sessionGenRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to start the call");
      setCallState("error");
      setStatusLine(language === "am" ? "ጥሪው አልተሳካም" : "Call failed");
      await hangUp(false);
    }
  }

  async function hangUp(markEnded = true, outcome: HangUpOutcome = "ABANDONED") {
    intentionalCloseRef.current = true;
    sessionGenRef.current += 1;
    setupDoneRef.current = false;
    pendingHangUpRef.current = false;
    if (hangUpTimerRef.current) {
      window.clearTimeout(hangUpTimerRef.current);
      hangUpTimerRef.current = null;
    }

    finalizeOpenLines();

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    micRef.current?.stop();
    micRef.current = null;
    sendAudioRef.current = null;

    try {
      sessionRef.current?.close();
    } catch {
      // already closed
    }
    sessionRef.current = null;

    await playerRef.current?.close();
    playerRef.current = null;

    if (callIdRef.current && markEnded) {
      void fetch("/api/calls", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          callId: callIdRef.current,
          outcome,
          summary:
            outcome === "INFO"
              ? "Ello ended the call after the conversation finished"
              : "Caller hung up from web receptionist",
        }),
      });
    }
    callIdRef.current = null;

    if (markEnded) {
      setCallState((current) =>
        current === "error" || current === "idle" ? current : "ended",
      );
      setStatusLine(language === "am" ? "ጥሪው ተቋረጠ" : "Call ended");
      setLevel(0);
    }
  }

  const isLive = callState === "live";
  const isConnecting = callState === "connecting";

  return (
    <section className="call-shell">
      <header className="call-top">
        <div>
          <p className="call-kicker">AutoCare Motors · Service desk</p>
          <h1>Ello</h1>
        </div>
        <div className="call-meta">
          <div className="lang-toggle" role="group" aria-label="Call language">
            <button
              type="button"
              className={language === "en" ? "lang-active" : ""}
              disabled={isLive || isConnecting}
              onClick={() => setLanguage("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={language === "am" ? "lang-active" : ""}
              disabled={isLive || isConnecting}
              onClick={() => setLanguage("am")}
            >
              አማ
            </button>
          </div>
          <span className={`pill ${isLive ? "pill-live" : ""}`}>
            {isLive ? "LIVE LINE" : callState.toUpperCase()}
          </span>
          <span className="timer">{formatDuration(seconds)}</span>
        </div>
      </header>

      <div className="call-stage">
        <div
          className={`orb ${isLive ? "orb-live" : ""} ${isConnecting ? "orb-connecting" : ""}`}
          style={{ ["--level" as string]: level }}
          aria-hidden
        />
        <p className="status">{statusLine}</p>
        <p className="hint">
          {language === "am"
            ? "ቀጣይ የስልክ ጥሪ — ይናገሩ፣ ቢቆርጡም ይቻላል። ቦታ ማስያዝ ወደ ዳታቤዝ ይቀመጣል።"
            : "Live phone-style call — speak naturally, interrupt anytime. Bookings still write to the database."}
        </p>
      </div>

      <div
        className="transcript"
        aria-live="polite"
        ref={transcriptScrollerRef}
      >
        {transcript.length === 0 ? (
          <p className="transcript-empty">
            {language === "am"
              ? "የጥሪ ጽሁፍ እዚህ ይታያል።"
              : "Caller and Ello lines appear as each turn streams in."}
          </p>
        ) : (
          transcript.map((line) => (
            <article
              key={line.id}
              className={`bubble ${line.role === "ello" ? "bubble-ello" : "bubble-caller"}${line.live ? " bubble-live" : ""}`}
            >
              <span>
                {line.role === "ello"
                  ? "Ello"
                  : language === "am"
                    ? "ደዋይ"
                    : "Caller"}
              </span>
              <p>{line.text}</p>
            </article>
          ))
        )}
        <div ref={transcriptEndRef} aria-hidden />
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="controls">
        {callState === "idle" ||
        callState === "ended" ||
        callState === "error" ? (
          <button type="button" className="answer" onClick={() => void answerCall()}>
            {language === "am" ? "ጥሪ መልስ" : "Answer call"}
          </button>
        ) : (
          <button
            type="button"
            className="hangup"
            onClick={() => void hangUp(true, "ABANDONED")}
            disabled={isConnecting}
          >
            {language === "am" ? "ዝጋ" : "Hang up"}
          </button>
        )}
      </div>
    </section>
  );
}
