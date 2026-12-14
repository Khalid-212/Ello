import "./load-env";
import { createServer } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { loadAppEnv } from "@ello/config";
import {
  claimCallForGateway,
  gatewayTelephonyWsUrl,
  getCall,
  recordCallUsage,
  startCallSession,
  verifyVoiceToken,
  voiceSigningSecret,
  type ActiveCallSession,
  type CallClientSink,
  type CallLanguage,
  type TenantContext,
} from "@ello/core";
import {
  aiPcm16ToPhoneMulaw,
  createTelephonyProviderFromEnv,
  phoneMulawToAiPcm16,
} from "@ello/telephony";
import { GeminiLiveProvider } from "@ello/voice-providers";

const env = loadAppEnv();
const port = Number(process.env.VOICE_GATEWAY_PORT ?? 8787);
const bindHost = process.env.VOICE_BIND ?? "127.0.0.1";
const signingSecret = voiceSigningSecret(process.env);
const provider = new GeminiLiveProvider(env.GEMINI_API_KEY);
const telephony = createTelephonyProviderFromEnv();
const allowedOrigins = new Set(
  [
    process.env.BETTER_AUTH_URL?.replace(/\/$/, ""),
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ].filter((value): value is string => Boolean(value)),
);

const DRAIN_MS = 15 * 60 * 1000;
let draining = false;
let activeSessions = 0;

type BrowserMessage =
  | { type: "audio"; data?: string }
  | { type: "hangup"; outcome?: "ABANDONED" | "INFO" };

function sendJson(socket: WebSocket, payload: unknown) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function tenantFromToken(businessId: string): TenantContext {
  return { businessId, role: "call", actor: "call" };
}

function browserSink(socket: WebSocket): CallClientSink {
  return {
    sendReady: (callId) => sendJson(socket, { type: "ready", callId }),
    sendAudio: (data) => sendJson(socket, { type: "audio", data }),
    sendTranscript: (event) => sendJson(socket, { type: "transcript", ...event }),
    sendInterrupted: () => sendJson(socket, { type: "interrupted" }),
    sendStatus: (status) => sendJson(socket, { type: "status", status }),
    sendEnded: (outcome, summary) =>
      sendJson(socket, { type: "ended", outcome, summary }),
    sendError: (message) => sendJson(socket, { type: "error", message }),
  };
}

function phoneSink(socket: WebSocket): CallClientSink {
  return {
    sendReady: () => undefined,
    sendAudio: (pcm16) => {
      if (socket.readyState !== socket.OPEN) return;
      socket.send(telephony.buildMediaFrame(aiPcm16ToPhoneMulaw(pcm16)));
    },
    sendTranscript: () => undefined,
    sendInterrupted: () => undefined,
    sendStatus: () => undefined,
    sendEnded: () => {
      if (socket.readyState === socket.OPEN) socket.close(1000, "call ended");
    },
    sendError: () => {
      if (socket.readyState === socket.OPEN) socket.close(1011, "call error");
    },
  };
}

async function openSession(input: {
  socket: WebSocket;
  callId: string;
  businessId: string;
  language: CallLanguage;
  sink: CallClientSink;
  source: "WEB_TEST" | "PHONE";
}) {
  const tenant = tenantFromToken(input.businessId);
  const call = await getCall(tenant, input.callId);
  if (!call) {
    input.sink.sendError("Call not found.");
    input.socket.close(1008, "Call not found");
    return null;
  }

  const claimed = await claimCallForGateway(tenant, call.id);
  if (!claimed) {
    input.sink.sendError("Call token already used.");
    input.socket.close(1008, "Token used");
    return null;
  }

  activeSessions += 1;
  const startedAt = Date.now();
  let usageWritten = false;
  try {
    const session = await startCallSession({
      tenant,
      callId: call.id,
      language: input.language,
      provider,
      sink: input.sink,
      hooks: {
        fallbackAudio: () =>
          provider.synthesizeFallback(
            "I'm sorry, I'm having trouble on this line. I've taken a message for the team to call you back.",
            input.language,
          ),
      },
    });

    const finishUsage = async () => {
      if (usageWritten) return;
      usageWritten = true;
      if (input.source === "PHONE") {
        const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        await recordCallUsage(tenant, {
          callId: call.id,
          kind: "TELEPHONY_SECONDS",
          quantity: seconds,
        });
      }
      activeSessions = Math.max(0, activeSessions - 1);
    };

    return { session, finishUsage };
  } catch (error) {
    activeSessions = Math.max(0, activeSessions - 1);
    throw error;
  }
}

const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(draining ? 503 : 200, {
      "content-type": "application/json",
    });
    response.end(
      JSON.stringify({
        ok: !draining,
        service: "ello-voice",
        draining,
        activeSessions,
      }),
    );
    return;
  }
  response.writeHead(404);
  response.end("Not found");
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname !== "/call" && url.pathname !== "/telephony") {
    socket.destroy();
    return;
  }
  if (draining) {
    socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit("connection", ws, request);
  });
});

wss.on("connection", (socket, request) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const isPhone = url.pathname === "/telephony";
  const origin = request.headers.origin;
  if (!isPhone && origin && !allowedOrigins.has(origin.replace(/\/$/, ""))) {
    sendJson(socket, { type: "error", message: "Origin not allowed." });
    socket.close(1008, "Origin not allowed");
    return;
  }

  if (isPhone && env.TELNYX_PUBLIC_KEY) {
    const streamUrl = gatewayTelephonyWsUrl(
      url.searchParams.get("token") ?? "",
      process.env,
    );
    const mediaOk = telephony.verifyMediaConnection?.({
      streamUrl,
      headers: {
        signature:
          (request.headers["telnyx-signature-ed25519"] as string | undefined) ??
          null,
        timestamp:
          (request.headers["telnyx-timestamp"] as string | undefined) ?? null,
      },
    });
    if (mediaOk === false) {
      socket.close(1008, "Invalid media signature");
      return;
    }
  }

  const token = url.searchParams.get("token") ?? "";
  const payload = verifyVoiceToken(token, signingSecret);
  if (!payload) {
    sendJson(socket, { type: "error", message: "Invalid or expired call token." });
    socket.close(1008, "Invalid token");
    return;
  }
  if (isPhone && payload.source !== "PHONE") {
    socket.close(1008, "Wrong token source");
    return;
  }
  if (!isPhone && payload.source === "PHONE") {
    socket.close(1008, "Wrong token source");
    return;
  }

  const sink = isPhone ? phoneSink(socket) : browserSink(socket);
  let session: ActiveCallSession | null = null;
  let finishUsage: (() => Promise<void>) | null = null;
  let cancelled = false;

  void (async () => {
    const opened = await openSession({
      socket,
      callId: payload.callId,
      businessId: payload.businessId,
      language: payload.language,
      sink,
      source: payload.source,
    });
    if (!opened) return;
    session = opened.session;
    finishUsage = opened.finishUsage;
    if (cancelled) {
      await session.hangUp("ABANDONED");
      await finishUsage();
    }
  })().catch((error) => {
    console.error("Voice session failed:", error);
    sink.sendError(
      error instanceof Error ? error.message : "Unable to start the live session.",
    );
    socket.close(1011, "Session failed");
  });

  socket.on("message", (raw, isBinary) => {
    const text = isBinary ? raw.toString() : String(raw);
    if (isPhone) {
      const frame = telephony.parseMediaFrame(text);
      if (frame.type === "media") {
        session?.pushCallerAudio(phoneMulawToAiPcm16(frame.payloadBase64));
      }
      if (frame.type === "stop") {
        void session?.hangUp("ABANDONED");
      }
      return;
    }

    let parsed: BrowserMessage;
    try {
      parsed = JSON.parse(text) as BrowserMessage;
    } catch {
      return;
    }
    if (parsed.type === "audio" && parsed.data) {
      session?.pushCallerAudio(parsed.data);
      return;
    }
    if (parsed.type === "hangup") {
      void session?.hangUp(parsed.outcome === "INFO" ? "INFO" : "ABANDONED");
    }
  });

  socket.on("close", () => {
    cancelled = true;
    void (async () => {
      await session?.hangUp("ABANDONED");
      await finishUsage?.();
    })();
  });
});

function beginDrain() {
  if (draining) return;
  draining = true;
  console.info("@ello/voice draining; no new calls");
  setTimeout(() => {
    process.exit(0);
  }, DRAIN_MS).unref();
}

process.on("SIGTERM", beginDrain);
process.on("SIGINT", beginDrain);

server.listen(port, bindHost, () => {
  console.info(
    `@ello/voice gateway listening on ws://${bindHost}:${port}/call and /telephony`,
  );
});
