"use client";

import { useEffect, useRef, useState } from "react";
import { PcmPlayer, startMicStreamer, type MicStreamer } from "@/lib/audio";
import type { CallLanguage } from "@ello/core";

type CallState = "idle" | "connecting" | "live" | "ended" | "error";

type TranscriptLine = {
  id: string;
  role: "caller" | "ello";
  text: string;
  live?: boolean;
};

type HangUpOutcome = "ABANDONED" | "INFO";

type GatewayMessage =
  | { type: "ready"; callId?: string }
  | { type: "audio"; data?: string }
  | {
      type: "transcript";
      role?: "caller" | "assistant";
      text?: string;
      finished?: boolean;
      interim?: boolean;
    }
  | { type: "interrupted" }
  | { type: "status"; status?: string }
  | { type: "ended"; outcome?: string; summary?: string }
  | { type: "error"; message?: string };

function mergeTranscript(prev: string, incoming: string) {
  if (!incoming) return prev;
  if (!prev) return incoming;
  if (incoming === prev) return prev;
  if (incoming.startsWith(prev)) return incoming;
  if (prev.startsWith(incoming)) return prev;

  const prevTrim = prev.trim();
  const nextTrim = incoming.trim();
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

export function VoiceCall({
  businessName,
  initialLanguage = "en",
  onLanguageChange,
}: {
  businessName: string;
  initialLanguage?: CallLanguage;
  onLanguageChange?: (language: CallLanguage) => void;
}) {
  const [language, setLanguageState] = useState<CallLanguage>(initialLanguage);

  function setLanguage(next: CallLanguage) {
    setLanguageState(next);
    if (next !== language) onLanguageChange?.(next);
  }
  const [callState, setCallState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [statusLine, setStatusLine] = useState("Line ready");
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [level, setLevel] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicStreamer | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const timerRef = useRef<number | null>(null);
  const callIdRef = useRef<string | null>(null);
  const sessionGenRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const sendAudioRef = useRef<((base64: string) => void) | null>(null);
  const callerLineIdRef = useRef<string | null>(null);
  const elloLineIdRef = useRef<string | null>(null);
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

  function replaceLiveLine(role: "caller" | "ello", text: string) {
    const clean = text.trimStart();
    if (!clean) return;
    const idRef = role === "caller" ? callerLineIdRef : elloLineIdRef;

    setTranscript((current) => {
      const id = idRef.current;
      if (!id) {
        const nextId = `${role}-${Date.now()}-${current.length}`;
        idRef.current = nextId;
        return [...current, { id: nextId, role, text: clean, live: true }];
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
          { id, role, text: chunk, live: !finished },
        ];
      } else {
        next = current.map((line) =>
          line.id === id
            ? {
                ...line,
                text: mergeTranscript(line.text, chunk),
                live: !finished,
              }
            : line,
        );
      }

      if (finished && id) {
        idRef.current = null;
        next = next.map((line) =>
          line.id === id
            ? { ...line, text: line.text.trim(), live: false }
            : line,
        );
      }

      return next;
    });
  }

  function handleGatewayMessage(message: GatewayMessage, generation: number) {
    if (generation !== sessionGenRef.current) return;

    if (message.type === "ready") {
      setCallState("live");
      setStatusLine(language === "am" ? "እያዳመጥኩ ነው" : "Listening");
    }

    if (message.type === "status" && message.status) {
      setStatusLine(message.status);
    }

    if (message.type === "audio" && message.data) {
      playerRef.current?.enqueueBase64Pcm(message.data);
      setStatusLine(language === "am" ? "ኤሎ እያወራ ነው" : "Ello speaking");
    }

    if (message.type === "interrupted") {
      playerRef.current?.interrupt();
      if (elloLineIdRef.current) {
        upsertTranscriptLine("ello", "", true);
      }
      setStatusLine(language === "am" ? "ደዋዩ እያወራ ነው" : "Caller speaking");
    }

    if (message.type === "transcript") {
      const role = message.role === "assistant" ? "ello" : "caller";
      if (message.interim && message.text) {
        replaceLiveLine(role, message.text);
        setStatusLine(
          role === "caller"
            ? language === "am"
              ? "ደዋዩ እያወራ ነው"
              : "Caller speaking"
            : language === "am"
              ? "ኤሎ እያወራ ነው"
              : "Ello speaking",
        );
        return;
      }
      upsertTranscriptLine(role, message.text ?? "", Boolean(message.finished));
    }

    if (message.type === "error") {
      setError(message.message ?? "The live audio line dropped.");
      setCallState("error");
      setStatusLine("Call failed");
    }

    if (message.type === "ended") {
      if (!intentionalCloseRef.current) {
        setCallState((current) =>
          current === "error" ? current : "ended",
        );
        setStatusLine(language === "am" ? "ጥሪው ተቋረጠ" : "Call ended");
      }
      void hangUp(false);
    }
  }

  async function answerCall() {
    const generation = ++sessionGenRef.current;
    intentionalCloseRef.current = false;
    setError(null);
    setCallState("connecting");
    setStatusLine(
      language === "am" ? "መስመሩን በማገናኘት ላይ…" : "Connecting to the service desk…",
    );
    setTranscript([]);
    setSeconds(0);
    callerLineIdRef.current = null;
    elloLineIdRef.current = null;
    sendAudioRef.current = null;

    try {
      const sessionRes = await fetch("/api/voice/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language }),
      });
      const sessionPayload = (await sessionRes.json()) as {
        callId?: string;
        wsUrl?: string;
        error?: string;
      };
      if (!sessionRes.ok || !sessionPayload.callId || !sessionPayload.wsUrl) {
        throw new Error(sessionPayload.error ?? "Could not open a live line");
      }
      if (generation !== sessionGenRef.current) return;
      callIdRef.current = sessionPayload.callId;

      const player = new PcmPlayer();
      await player.resume();
      if (generation !== sessionGenRef.current) return;
      playerRef.current = player;

      await new Promise<void>((resolve, reject) => {
        const socket = new WebSocket(sessionPayload.wsUrl!);
        socketRef.current = socket;

        socket.addEventListener("open", () => {
          if (generation !== sessionGenRef.current) {
            socket.close();
            reject(new Error("Superseded"));
            return;
          }
          sendAudioRef.current = (base64) => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: "audio", data: base64 }));
            }
          };
          resolve();
        });

        socket.addEventListener("message", (event) => {
          try {
            handleGatewayMessage(
              JSON.parse(String(event.data)) as GatewayMessage,
              generation,
            );
          } catch {
            // ignore malformed frames
          }
        });

        socket.addEventListener("error", () => {
          if (generation !== sessionGenRef.current) return;
          reject(new Error("Could not reach the voice gateway"));
        });

        socket.addEventListener("close", () => {
          if (generation !== sessionGenRef.current) return;
          if (intentionalCloseRef.current) return;
          setCallState((current) =>
            current === "connecting" || current === "live" ? "error" : current,
          );
          setError((current) => current ?? "The live session closed unexpectedly.");
          sendAudioRef.current = null;
        });
      });

      const mic = await startMicStreamer(
        (base64) => {
          sendAudioRef.current?.(base64);
        },
        (rms) => {
          setLevel((value) => Math.min(1, value * 0.55 + rms * 3.2));
        },
      );
      if (generation !== sessionGenRef.current) {
        mic.stop();
        socketRef.current?.close();
        return;
      }
      micRef.current = mic;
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

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    micRef.current?.stop();
    micRef.current = null;
    sendAudioRef.current = null;

    const socket = socketRef.current;
    socketRef.current = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "hangup", outcome }));
      socket.close();
    }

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
      <aside className="call-board">
        <p className="call-kicker">{businessName}</p>
        <h1>Line</h1>
        <div className="call-meta">
          <span className={`pill ${isLive ? "pill-live" : ""}`}>
            {isLive
              ? "Live"
              : callState === "idle"
                ? "Ready"
                : callState === "connecting"
                  ? "Connecting"
                  : callState === "ended"
                    ? "Ended"
                    : callState === "error"
                      ? "Error"
                      : callState}
          </span>
          <span className="timer">{formatDuration(seconds)}</span>
        </div>
        <div
          className="level-track"
          style={{ ["--level" as string]: level }}
          aria-hidden
        >
          <div className="level-fill" />
        </div>
        <p className="status">{statusLine}</p>
        <p className="hint">
          {language === "am"
            ? "ቀጣይ የስልክ ጥሪ — ይናገሩ፣ ቢቆርጡም ይቻላል። ቦታ ማስያዝ ወደ ዳታቤዝ ይቀመጣል።"
            : "Speak as a caller. Bookings and messages write to this business."}
        </p>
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
      </aside>

      <div
        className="transcript"
        aria-live="polite"
        ref={transcriptScrollerRef}
      >
        {transcript.length === 0 ? (
          <p className="transcript-empty">
            {language === "am"
              ? "የጥሪ ጽሁፍ እዚህ ይታያል።"
              : "Transcript appears here as the call proceeds."}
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
    </section>
  );
}
