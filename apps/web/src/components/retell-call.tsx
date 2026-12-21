"use client";

import { useEffect, useRef, useState } from "react";
import { RetellWebClient } from "retell-client-js-sdk";
import type { CallLanguage } from "@ello/core";
import { VoicePicker } from "@/components/voice-picker";

type CallState = "idle" | "connecting" | "live" | "ended" | "error";

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function stateLabel(state: CallState) {
  switch (state) {
    case "live":
      return "Live";
    case "connecting":
      return "Connecting";
    case "ended":
      return "Ended";
    case "error":
      return "Error";
    default:
      return "Ready";
  }
}

export function RetellCall({
  businessName,
  onLanguageChange,
  publicMode = false,
  startPath = "/api/retell/web-call",
}: {
  businessName: string;
  onLanguageChange?: (language: CallLanguage) => void;
  publicMode?: boolean;
  startPath?: string;
}) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [statusLine, setStatusLine] = useState("Line ready");
  const [level, setLevel] = useState(0);

  const clientRef = useRef<RetellWebClient | null>(null);
  const levelRef = useRef<number | null>(null);

  function stopLevel() {
    if (levelRef.current) window.clearInterval(levelRef.current);
    levelRef.current = null;
    setLevel(0);
  }

  useEffect(() => {
    return () => {
      clientRef.current?.stopCall();
      if (levelRef.current) window.clearInterval(levelRef.current);
      levelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (callState !== "live") return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  function markEnded() {
    stopLevel();
    setCallState((current) => (current === "error" ? current : "ended"));
    setStatusLine("Call ended");
  }

  async function answerCall() {
    setError(null);
    setSeconds(0);
    setCallState("connecting");
    setStatusLine("Connecting…");

    try {
      const res = await fetch(startPath, { method: "POST" });
      const payload = (await res.json()) as {
        callId?: string;
        retellCallId?: string;
        accessToken?: string;
        iceServers?: RTCIceServer[];
        error?: string;
      };
      if (!res.ok || !payload.callId || !payload.accessToken) {
        throw new Error(payload.error ?? "Could not open a live line");
      }

      const client = new RetellWebClient();
      clientRef.current = client;
      client.on("call_started", () => {
        setCallState("live");
        setStatusLine("Listening");
        levelRef.current = window.setInterval(() => {
          const volume = client.analyzerComponent?.calculateVolume() ?? 0;
          setLevel((value) => Math.min(1, value * 0.55 + volume * 3.2));
        }, 80);
      });
      client.on("agent_start_talking", () => setStatusLine("Ello speaking"));
      client.on("agent_stop_talking", () => setStatusLine("Listening"));
      client.on("call_ended", () => markEnded());
      client.on("error", (err: unknown) => {
        console.error(err);
        setError("The live audio line dropped.");
        setCallState("error");
        setStatusLine("Call failed");
        client.stopCall();
        markEnded();
      });

      await client.startCall({
        callId: payload.retellCallId,
        accessToken: payload.accessToken,
        transport: "gateway",
        iceServers: payload.iceServers,
      });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Unable to start the call");
      setCallState("error");
      setStatusLine("Call failed");
      clientRef.current?.stopCall();
      clientRef.current = null;
    }
  }

  function hangUp() {
    clientRef.current?.stopCall();
    clientRef.current = null;
    markEnded();
  }

  const isLive = callState === "live";
  const isConnecting = callState === "connecting";

  return (
    <section className="call-shell call-shell-solo">
      <aside className="call-board">
        <div className="call-board-top">
          <p className="call-kicker">{businessName}</p>
          <h1>Line</h1>
          <p className="hint">
            {publicMode
              ? "Speak as a caller. Bookings and messages go to this business."
              : "Browser test on Retell. Speak as a caller — bookings and messages write to this business."}
          </p>
        </div>

        <div className="call-stage" aria-live="polite">
          <div className="call-meta">
            <span className={`pill ${isLive ? "pill-live" : ""}`}>
              {stateLabel(callState)}
            </span>
            <span className="timer">{formatDuration(seconds)}</span>
          </div>
          <p className="status">{statusLine}</p>
          <div
            className="level-track"
            style={{ ["--level" as string]: level }}
            aria-hidden
          >
            <div className="level-fill" />
          </div>
        </div>

        <div className="call-board-foot">
          {publicMode ? null : (
            <>
              <VoicePicker disabled={isLive || isConnecting} />
              <div className="lang-toggle" role="group" aria-label="Call language">
                <button type="button" className="lang-active" disabled={isLive || isConnecting}>
                  EN
                </button>
                <button
                  type="button"
                  disabled={isLive || isConnecting}
                  onClick={() => onLanguageChange?.("am")}
                >
                  አማ
                </button>
              </div>
            </>
          )}
          {error ? <p className="error">{error}</p> : null}
          <div className="controls">
            {callState === "idle" || callState === "ended" || callState === "error" ? (
              <button type="button" className="answer" onClick={() => void answerCall()}>
                Answer call
              </button>
            ) : (
              <button
                type="button"
                className="hangup"
                onClick={hangUp}
                disabled={isConnecting}
              >
                Hang up
              </button>
            )}
          </div>
        </div>
      </aside>
    </section>
  );
}
