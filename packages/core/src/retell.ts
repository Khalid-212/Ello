import { createHash } from "node:crypto";
import type { FunctionDeclaration } from "@google/genai";
import { prisma } from "@ello/db";
import Retell from "retell-sdk";
import { executeAgentTool, toolDeclarationsForTenant } from "./agent-tools";
import { applyCampaignCallResult, type OutboundDialer } from "./campaigns";
import {
  currentAgentConfig,
  getBusinessForTenant,
  openingLine,
} from "./business";
import {
  createCall,
  endCall,
  getCall,
  recordCallUsage,
  setCallProviderId,
  setCallSummary,
  type CallOutcomeName,
} from "./calls";
import { receptionistSystemPrompt } from "./receptionist-prompt";
import type { TenantContext } from "./tenancy";

export const RETELL_DEFAULT_VOICE = "retell-Cimo";
export const RETELL_DEFAULT_MODEL = "tell-1";
export const RETELL_TOOL_TIMEOUT_MS = 10_000;
/** Slightly eager turn-taking; tenants can raise or lower in Settings. */
export const RETELL_DEFAULT_RESPONSIVENESS = 0.9;
export const RETELL_DEFAULT_INTERRUPTION = 0.8;
export const RETELL_TIMING_MIN = 0.5;
export const RETELL_TIMING_MAX = 1;

/** Gemini Live names that used to live in AgentConfig.voice — not valid Retell ids. */
const LEGACY_GEMINI_VOICES = new Set([
  "Aoede",
  "Puck",
  "Charon",
  "Kore",
  "Fenrir",
  "Leda",
  "Orus",
  "Zephyr",
]);

/**
 * OpenAI realtime voices need gpt-live models. Ello's Retell LLM uses cascading
 * tell-1, so those voices cannot be applied to the agent.
 */
export function isRetellCascadingVoice(voiceId: string) {
  const id = voiceId.trim();
  if (!id) return false;
  if (LEGACY_GEMINI_VOICES.has(id)) return false;
  if (id.startsWith("openai-")) return false;
  return true;
}

export function resolveRetellVoiceId(
  stored: string | null | undefined,
  fallback: string = RETELL_DEFAULT_VOICE,
) {
  const value = stored?.trim();
  if (!value || !isRetellCascadingVoice(value)) return fallback;
  return value;
}

function isNotFoundError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  return (
    ("status" in error && error.status === 404) ||
    ("statusCode" in error && error.statusCode === 404)
  );
}

const SLOW_TOOLS = new Set([
  "check_availability",
  "create_booking",
  "find_my_bookings",
  "reschedule_booking",
  "cancel_booking",
  "take_message",
]);

const FAILED_REASONS = /^(error_|dial_|telephony_)|^(invalid_destination|sip_routing_error|concurrency_limit_reached|no_concurrency_fallback|credit_exhausted|budget_reached|network_blocked|no_valid_payment)$/;

export type RetellSettings = {
  apiKey: string;
  /** Key used to verify X-Retell-Signature. Must be the dashboard key with the webhook badge. */
  webhookApiKey: string;
  publicBaseUrl: string | null;
  voiceId: string;
  model: string;
};

export type RetellVoice = {
  voice_id: string;
  voice_name: string;
  gender: string;
  provider: string;
  accent?: string;
  preview_audio_url?: string;
};

export type RetellApi = {
  llm: {
    create(body: Retell.LlmCreateParams): Promise<{ llm_id: string }>;
    update(id: string, body: Retell.LlmUpdateParams): Promise<unknown>;
  };
  agent: {
    create(body: Retell.AgentCreateParams): Promise<{ agent_id: string }>;
    update(id: string, body: Retell.AgentUpdateParams): Promise<unknown>;
  };
    call: {
      createWebCall(body: Retell.CallCreateWebCallParams): Promise<{
        call_id: string;
        access_token: string;
        transport: string;
        ice_servers: unknown[];
      }>;
      createPhoneCall?(body: {
        from_number: string;
        to_number: string;
        override_agent_id?: string;
        metadata?: Record<string, string>;
        retell_llm_dynamic_variables?: Record<string, string>;
      }): Promise<{ call_id: string }>;
    };
  voice: {
    list(): Promise<RetellVoice[]>;
  };
};

export type RetellTranscriptTurn = { role: string; content: string };

export type RetellCallPayload = {
  call_id: string;
  agent_id: string;
  call_type?: "web_call" | "phone_call";
  direction?: "inbound" | "outbound";
  from_number?: string;
  to_number?: string;
  metadata?: unknown;
  transcript_object?: RetellTranscriptTurn[];
  disconnection_reason?: string;
  duration_ms?: number;
  call_analysis?: { call_summary?: string };
};

export function retellSettings(
  env: NodeJS.ProcessEnv = process.env,
): RetellSettings | null {
  const apiKey = env.RETELL_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    webhookApiKey: env.RETELL_WEBHOOK_API_KEY?.trim() || apiKey,
    publicBaseUrl: env.RETELL_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "") || null,
    voiceId: env.RETELL_VOICE_ID?.trim() || RETELL_DEFAULT_VOICE,
    model: env.RETELL_LLM_MODEL?.trim() || RETELL_DEFAULT_MODEL,
  };
}

export function createRetellApi(settings: RetellSettings): RetellApi {
  const client = new Retell({ apiKey: settings.apiKey });
  return {
    llm: client.llm,
    agent: client.agent,
    call: client.call,
    voice: {
      list: async () => {
        const listed = await client.voice.list();
        return (Array.isArray(listed) ? listed : []) as RetellVoice[];
      },
    },
  };
}

/** Live PSTN dials stay off unless the owner sets this after a TCPA review. */
export function liveOutboundDialsEnabled(
  env: NodeJS.ProcessEnv = process.env,
) {
  return env.OUTBOUND_DIALS_ENABLED === "1";
}

export function createLiveOutboundDialer(
  env: NodeJS.ProcessEnv = process.env,
): OutboundDialer | null {
  if (!liveOutboundDialsEnabled(env)) return null;
  const settings = retellSettings(env);
  if (!settings) return null;
  const api = createRetellApi(settings);
  return {
    async place(request) {
      if (!request.fromE164) {
        return { placed: false, reason: "Choose a from-number before calling." };
      }
      const placeCall = api.call.createPhoneCall;
      if (!placeCall) {
        return {
          placed: false,
          liveBlocked: true,
          reason: "This Retell client cannot place phone calls.",
        };
      }
      try {
        const created = await placeCall({
          from_number: request.fromE164,
          to_number: request.toE164,
          override_agent_id: request.agentId ?? undefined,
          metadata: request.metadata,
          retell_llm_dynamic_variables: request.variables,
        });
        return { placed: true, providerCallId: created.call_id };
      } catch (error) {
        return {
          placed: false,
          reason:
            error instanceof Error ? error.message : "Retell rejected the dial.",
        };
      }
    },
  };
}

export async function verifyRetellSignature(
  rawBody: string,
  apiKey: string,
  signature: string | null,
) {
  if (!signature) return false;
  try {
    return await Retell.verify(rawBody, apiKey, signature);
  } catch {
    return false;
  }
}

/** Gemini declarations use upper-case `Type` enums; Retell wants JSON Schema. */
export function toJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "type" && typeof value === "string") {
      out.type = value.toLowerCase();
    } else if (key === "properties" && value && typeof value === "object") {
      out.properties = Object.fromEntries(
        Object.entries(value).map(([name, prop]) => [name, toJsonSchema(prop)]),
      );
    } else if (key === "items") {
      out.items = toJsonSchema(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

function callContextBlock(timezone: string) {
  return `
CALL CONTEXT:
- Current time (${timezone}): {{current_time_${timezone}}}
- Calendar for the coming days (${timezone}): {{current_calendar_${timezone}}}
- Resolve "today", "tomorrow", or a weekday into a YYYY-MM-DD date using the calendar above before calling a tool.
- Caller's phone number: {{user_number}}. If it is a real phone number, offer to use it for the booking and read it back to confirm instead of asking for it. If it is empty, ask for their number.
- Outbound offer, empty on a normal inbound call: {{offer}}
- Outbound contact name, empty when this is not a campaign: {{customer_name}}
- Outbound script, empty when this is not a campaign: {{campaign_script}}
- If offer is not empty, this is a campaign call. Greet customer_name when it is not empty, state the offer, and follow campaign_script. Do not invent a discount.
- If they ask not to be called again, call opt_out with their number, confirm they will not be called, then end_call.
`.trim();
}

export function buildRetellLlmConfig(input: {
  prompt: string;
  greeting?: string | null;
  timezone: string;
  declarations: FunctionDeclaration[];
  baseUrl: string;
  model: string;
}): Retell.LlmCreateParams {
  const tools: NonNullable<Retell.LlmCreateParams["general_tools"]> = [];
  for (const declaration of input.declarations) {
    if (!declaration.name) continue;
    if (declaration.name === "end_call") {
      tools.push({
        type: "end_call",
        name: "end_call",
        description:
          "Hang up after a brief goodbye once the caller's need is met, they say they are done, say goodbye, or ask to hang up. Call this instead of staying on the line.",
      });
      continue;
    }
    const slow = SLOW_TOOLS.has(declaration.name);
    tools.push({
      type: "custom",
      name: declaration.name,
      description: declaration.description ?? declaration.name,
      url: `${input.baseUrl}/api/retell/tools`,
      method: "POST",
      parameters: toJsonSchema(
        declaration.parameters ?? { type: "OBJECT", properties: {} },
      ) as Retell.LlmCreateParams.CustomTool.Parameters,
      speak_during_execution: slow,
      ...(slow
        ? {
            execution_message_description:
              "Say a short, natural filler such as 'One moment while I check that.'",
          }
        : {}),
      speak_after_execution: true,
      timeout_ms: RETELL_TOOL_TIMEOUT_MS,
    });
  }

  return {
    general_prompt: `${input.prompt}\n\n${callContextBlock(input.timezone)}`,
    begin_message: input.greeting?.trim() || null,
    start_speaker: "agent",
    model_config: { type: "cascading", primary: { model: input.model } },
    general_tools: tools,
    default_dynamic_variables: {
      offer: "",
      customer_name: "",
      campaign_script: "",
    },
  } as Retell.LlmCreateParams;
}

export function clampRetellTiming(
  value: number | null | undefined,
  fallback: number,
) {
  if (value == null || Number.isNaN(value)) return fallback;
  const rounded = Math.round(value * 100) / 100;
  return Math.min(RETELL_TIMING_MAX, Math.max(RETELL_TIMING_MIN, rounded));
}

export function buildRetellAgentConfig(input: {
  businessName: string;
  voiceId: string;
  baseUrl: string;
  responsiveness?: number | null;
  interruptionSensitivity?: number | null;
}) {
  return {
    agent_name: `Ello · ${input.businessName}`.slice(0, 120),
    voice_id: input.voiceId,
    language: "en-US",
    webhook_url: `${input.baseUrl}/api/retell/webhook`,
    webhook_events: [
      "call_started",
      "call_ended",
      "call_analyzed",
      "transcript_updated",
    ],
    responsiveness: clampRetellTiming(
      input.responsiveness,
      RETELL_DEFAULT_RESPONSIVENESS,
    ),
    interruption_sensitivity: clampRetellTiming(
      input.interruptionSensitivity,
      RETELL_DEFAULT_INTERRUPTION,
    ),
    enable_dynamic_responsiveness: true,
    // Stop the "okay, carry on" nudges after short pauses.
    reminder_max_count: 0,
    reminder_trigger_ms: 25_000,
    stt_mode: "accurate",
    end_call_after_silence_ms: 90_000,
    max_call_duration_ms: 20 * 60_000,
  } satisfies Omit<Retell.AgentCreateParams, "response_engine">;
}

const syncInFlight = new Map<string, Promise<{ agentId: string; llmId: string }>>();

/** Creates or updates the business's Retell LLM and agent when the generated config changed. */
export function ensureRetellAgent(
  ctx: TenantContext,
  settings: RetellSettings,
  api: RetellApi = createRetellApi(settings),
) {
  const pending = syncInFlight.get(ctx.businessId);
  if (pending) return pending;
  const run = syncRetellAgent(ctx, settings, api).finally(() => {
    syncInFlight.delete(ctx.businessId);
  });
  syncInFlight.set(ctx.businessId, run);
  return run;
}

async function syncRetellAgent(
  ctx: TenantContext,
  settings: RetellSettings,
  api: RetellApi,
) {
  if (!settings.publicBaseUrl) {
    throw new Error(
      "RETELL_PUBLIC_BASE_URL is required so Retell can reach Ello's tools and webhooks.",
    );
  }
  const business = await getBusinessForTenant(ctx);
  if (!business) throw new Error("Business not found.");
  const agent = currentAgentConfig(business);

  const llmConfig = buildRetellLlmConfig({
    prompt: await receptionistSystemPrompt("en", ctx),
    greeting: openingLine(
      business.name,
      agent?.greeting,
      null,
      agent?.disclosure,
    ),
    timezone: business.timezone,
    declarations: await toolDeclarationsForTenant(ctx),
    baseUrl: settings.publicBaseUrl,
    model: settings.model,
  });
  const voiceId = resolveRetellVoiceId(agent?.voice, settings.voiceId);
  if (agent?.voice && agent.voice !== voiceId) {
    await prisma.agentConfig.update({
      where: { id: agent.id },
      data: { voice: voiceId },
    });
  }

  const agentConfig = buildRetellAgentConfig({
    businessName: business.name,
    voiceId,
    baseUrl: settings.publicBaseUrl,
    responsiveness: agent?.retellResponsiveness,
    interruptionSensitivity: agent?.retellInterruptionSensitivity,
  });
  const hash = createHash("sha256")
    .update(JSON.stringify({ llmConfig, agentConfig }))
    .digest("hex");

  if (
    business.retellAgentId &&
    business.retellLlmId &&
    business.retellSyncHash === hash
  ) {
    return { agentId: business.retellAgentId, llmId: business.retellLlmId };
  }

  let llmId: string | null = business.retellLlmId;
  if (llmId) {
    try {
      await api.llm.update(llmId, llmConfig);
    } catch (error) {
      if (!isNotFoundError(error)) throw error;
      llmId = null;
    }
  }
  if (!llmId) {
    llmId = (await api.llm.create(llmConfig)).llm_id;
  }

  const agentBody = {
    ...agentConfig,
    response_engine: { type: "retell-llm" as const, llm_id: llmId },
  };
  let agentId: string | null = business.retellAgentId;
  if (agentId) {
    try {
      await api.agent.update(agentId, agentBody);
    } catch (error) {
      if (!isNotFoundError(error)) throw error;
      agentId = null;
    }
  }
  if (!agentId) {
    agentId = (await api.agent.create(agentBody)).agent_id;
  }

  await prisma.business.update({
    where: { id: business.id },
    data: { retellAgentId: agentId, retellLlmId: llmId, retellSyncHash: hash },
  });
  return { agentId, llmId };
}

function metadataField(metadata: unknown, key: string) {
  if (!metadata || typeof metadata !== "object") return null;
  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

/**
 * Maps a signed Retell call to the Ello tenant and call row. The business comes
 * from the agent id; metadata is only trusted when it agrees with it.
 */
export async function resolveRetellCall(call: RetellCallPayload) {
  if (!call?.call_id || !call.agent_id) return null;
  const business = await prisma.business.findUnique({
    where: { retellAgentId: call.agent_id },
    select: { id: true },
  });
  if (!business) return null;

  const metaBusinessId = metadataField(call.metadata, "businessId");
  if (metaBusinessId && metaBusinessId !== business.id) return null;

  const ctx: TenantContext = {
    businessId: business.id,
    role: "call",
    actor: "call",
  };
  const source: "PHONE" | "WEB_TEST" =
    call.call_type === "phone_call" ? "PHONE" : "WEB_TEST";

  const metaCallId = metadataField(call.metadata, "elloCallId");
  if (metaCallId) {
    const existing = await getCall(ctx, metaCallId);
    if (existing && existing.providerCallId === call.call_id) {
      return { ctx, callId: existing.id, source };
    }
    if (existing && !existing.providerCallId) {
      await setCallProviderId(ctx, {
        callId: existing.id,
        providerCallId: call.call_id,
      });
      return { ctx, callId: existing.id, source };
    }
  }

  const created = await createCall(ctx, {
    source,
    summary: source === "PHONE" ? "Phone call in progress" : "Web test call",
    fromE164: call.from_number,
    toE164: call.to_number,
    providerCallId: call.call_id,
    aiProvider: "retell",
  });
  if (!created) return null;
  return { ctx, callId: created.id, source };
}

export async function runRetellTool(input: {
  name: string;
  args: Record<string, unknown>;
  call: RetellCallPayload;
}) {
  const resolved = await resolveRetellCall(input.call);
  if (!resolved) return null;
  return executeAgentTool(input.name, input.args ?? {}, {
    callId: resolved.callId,
    tenant: resolved.ctx,
    source: resolved.source,
    timeoutMs: RETELL_TOOL_TIMEOUT_MS - 2_000,
  });
}

function transcriptRole(role: string) {
  return role === "user" ? "caller" : "assistant";
}

async function syncTranscript(
  ctx: TenantContext,
  callId: string,
  turns: RetellTranscriptTurn[] | undefined,
  final: boolean,
) {
  if (!turns?.length) return;
  const written = await prisma.callEvent.findMany({
    where: { businessId: ctx.businessId, callId, type: "TRANSCRIPT" },
    select: { payload: true },
  });
  const seen = new Set(
    written
      .map((event) => (event.payload as { retellIndex?: unknown } | null)?.retellIndex)
      .filter((index): index is number => typeof index === "number"),
  );
  // The newest turn may still be growing until the next turn starts.
  const settled = final ? turns.length : turns.length - 1;
  for (let index = 0; index < settled; index += 1) {
    const turn = turns[index];
    const text = turn?.content?.trim();
    if (!text || seen.has(index) || turn.role === "transfer_target") continue;
    await prisma.$transaction(async (tx) => {
      const last = await tx.callEvent.findFirst({
        where: { callId },
        orderBy: { sequence: "desc" },
        select: { sequence: true },
      });
      await tx.callEvent.create({
        data: {
          businessId: ctx.businessId,
          callId,
          sequence: (last?.sequence ?? 0) + 1,
          type: "TRANSCRIPT",
          role: transcriptRole(turn.role),
          payload: { text, retellIndex: index },
        },
      });
    });
  }
}

export function retellOutcome(call: RetellCallPayload): {
  outcome: CallOutcomeName;
  summary: string;
} {
  const reason = call.disconnection_reason ?? "";
  if (FAILED_REASONS.test(reason)) {
    return { outcome: "FAILED", summary: `Call failed (${reason})` };
  }
  const callerSpoke = (call.transcript_object ?? []).some(
    (turn) => turn.role === "user" && turn.content?.trim(),
  );
  if (!callerSpoke) {
    return { outcome: "ABANDONED", summary: "Caller hung up before speaking" };
  }
  return { outcome: "INFO", summary: "Call completed" };
}

export async function handleRetellWebhook(input: {
  event: string;
  call: RetellCallPayload;
}) {
  const resolved = await resolveRetellCall(input.call);
  if (!resolved) return { handled: false as const };
  const { ctx, callId } = resolved;

  switch (input.event) {
    case "transcript_updated":
      await syncTranscript(ctx, callId, input.call.transcript_object, false);
      break;
    case "call_ended": {
      await syncTranscript(ctx, callId, input.call.transcript_object, true);
      const existing = await getCall(ctx, callId);
      if (existing && !existing.endedAt) {
        const mapped = retellOutcome(input.call);
        const voicemail = /voicemail/i.test(input.call.disconnection_reason ?? "");
        await endCall(ctx, { callId, ...mapped });
        await applyCampaignCallResult(ctx, {
          providerCallId: input.call.call_id,
          outcome: voicemail ? "VOICEMAIL" : mapped.outcome,
          voicemail,
          detail: mapped.summary,
        });
        const seconds = Math.round((input.call.duration_ms ?? 0) / 1000);
        await recordCallUsage(ctx, {
          callId,
          kind: "VOICE_AGENT_SECONDS",
          quantity: seconds,
        });
      }
      break;
    }
    case "call_analyzed": {
      const summary = input.call.call_analysis?.call_summary?.trim();
      if (summary) await setCallSummary(ctx, { callId, summary });
      break;
    }
  }
  return { handled: true as const, callId };
}

export async function startRetellWebCall(
  ctx: TenantContext,
  settings: RetellSettings,
  api: RetellApi = createRetellApi(settings),
) {
  const { agentId } = await ensureRetellAgent(ctx, settings, api);
  const call = await createCall(ctx, {
    source: "WEB_TEST",
    summary: "Web test call",
    aiProvider: "retell",
    aiModel: settings.model,
  });
  if (!call) throw new Error("Business not found.");

  const web = await api.call.createWebCall({
    agent_id: agentId,
    agent_version: "latest",
    metadata: { elloCallId: call.id, businessId: ctx.businessId },
  });
  await setCallProviderId(ctx, { callId: call.id, providerCallId: web.call_id });

  return {
    callId: call.id,
    retellCallId: web.call_id,
    accessToken: web.access_token,
    transport: web.transport,
    iceServers: web.ice_servers,
  };
}

export async function listRetellVoices(
  settings: RetellSettings,
  api: RetellApi = createRetellApi(settings),
) {
  const voices = await api.voice.list();
  return voices
    .filter(
      (voice) =>
        voice.voice_id &&
        voice.voice_name &&
        isRetellCascadingVoice(voice.voice_id),
    )
    .sort((a, b) => a.voice_name.localeCompare(b.voice_name));
}

/** Persists the Retell voice on AgentConfig and re-syncs the live agent. */
export async function setAgentVoice(
  ctx: TenantContext,
  voiceId: string,
  settings: RetellSettings,
  api: RetellApi = createRetellApi(settings),
) {
  const clean = resolveRetellVoiceId(voiceId, "");
  if (!clean) throw new Error("voiceId is required");
  if (LEGACY_GEMINI_VOICES.has(voiceId.trim())) {
    throw new Error("That voice is for the old Gemini line, not Retell.");
  }
  if (!isRetellCascadingVoice(voiceId.trim())) {
    throw new Error(
      "That voice needs Retell's gpt-live models. Pick a Retell or ElevenLabs voice instead.",
    );
  }
  const business = await getBusinessForTenant(ctx);
  if (!business) throw new Error("Business not found.");
  const agent = currentAgentConfig(business);
  if (!agent) throw new Error("Agent config missing.");

  await prisma.agentConfig.update({
    where: { id: agent.id },
    data: { voice: clean },
  });
  await prisma.business.update({
    where: { id: business.id },
    data: { retellSyncHash: null },
  });
  return ensureRetellAgent(ctx, settings, api);
}

export type AgentTimingInput = {
  responsiveness: number;
  interruptionSensitivity: number;
};

/** Persists Retell turn-taking knobs and re-syncs the live agent. */
export async function setAgentTiming(
  ctx: TenantContext,
  input: AgentTimingInput,
  settings: RetellSettings,
  api: RetellApi = createRetellApi(settings),
) {
  const responsiveness = clampRetellTiming(
    input.responsiveness,
    RETELL_DEFAULT_RESPONSIVENESS,
  );
  const interruptionSensitivity = clampRetellTiming(
    input.interruptionSensitivity,
    RETELL_DEFAULT_INTERRUPTION,
  );
  const business = await getBusinessForTenant(ctx);
  if (!business) throw new Error("Business not found.");
  const agent = currentAgentConfig(business);
  if (!agent) throw new Error("Agent config missing.");

  await prisma.agentConfig.update({
    where: { id: agent.id },
    data: {
      retellResponsiveness: responsiveness,
      retellInterruptionSensitivity: interruptionSensitivity,
    },
  });

  // Apply timing immediately without re-sending voice (avoids openai/gpt-live
  // mismatches blocking a slider save). Full sync still runs to refresh hash.
  if (business.retellAgentId) {
    try {
      await api.agent.update(business.retellAgentId, {
        responsiveness,
        interruption_sensitivity: interruptionSensitivity,
        enable_dynamic_responsiveness: true,
      });
    } catch {
      // Fall through to full sync below.
    }
  }

  await prisma.business.update({
    where: { id: business.id },
    data: { retellSyncHash: null },
  });
  return {
    responsiveness,
    interruptionSensitivity,
    sync: await ensureRetellAgent(ctx, settings, api),
  };
}

export async function getRetellCallLive(ctx: TenantContext, callId: string) {
  const call = await getCall(ctx, callId);
  if (!call) return null;
  const events = await prisma.callEvent.findMany({
    where: { businessId: ctx.businessId, callId: call.id, type: "TRANSCRIPT" },
    orderBy: { sequence: "asc" },
    select: { sequence: true, role: true, payload: true },
  });
  return {
    id: call.id,
    outcome: call.outcome,
    summary: call.summary,
    endedAt: call.endedAt,
    turns: events.map((event) => ({
      sequence: event.sequence,
      role: event.role,
      text: String((event.payload as { text?: unknown } | null)?.text ?? ""),
    })),
  };
}
