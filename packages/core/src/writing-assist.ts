import { GoogleGenAI } from "@google/genai";
import { canEditBusiness } from "./roles";
import type { TenantRole } from "./tenancy";

export const WRITING_FIELDS = [
  "offering_description",
  "business_about",
  "campaign_offer",
  "campaign_script",
] as const;

export type WritingField = (typeof WRITING_FIELDS)[number];

export const WRITING_FIELD_LIMITS: Record<WritingField, number> = {
  offering_description: 500,
  business_about: 2000,
  campaign_offer: 2000,
  campaign_script: 4000,
};

export const WRITING_ASSIST_RATE_LIMIT = {
  windowMs: 10 * 60 * 1000,
  max: 20,
} as const;

const hits = new Map<string, number[]>();

export type WritingAssistInput = {
  field: string;
  text?: string;
  name?: string;
};

export type WritingAssistResult =
  | { ok: true; text: string; mode: "draft" | "fix" }
  | { ok: false; error: string; status: number };

export type WritingWriter = (prompt: string) => Promise<string>;

export function isWritingField(value: string): value is WritingField {
  return (WRITING_FIELDS as readonly string[]).includes(value);
}

export function resetWritingAssistRateLimit() {
  hits.clear();
}

export function allowWritingAssist(userId: string, now = Date.now()) {
  const key = userId.trim() || "unknown";
  const recent = (hits.get(key) ?? []).filter(
    (stamp) => now - stamp < WRITING_ASSIST_RATE_LIMIT.windowMs,
  );
  if (recent.length >= WRITING_ASSIST_RATE_LIMIT.max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function canAssistWriting(role: TenantRole | null, field: WritingField) {
  if (role == null) return field === "business_about";
  return canEditBusiness(role);
}

function clip(text: string, limit: number) {
  return text.trim().slice(0, limit);
}

export function parseWritingAssistInput(input: WritingAssistInput):
  | {
      ok: true;
      field: WritingField;
      text: string;
      name: string;
      mode: "draft" | "fix";
    }
  | { ok: false; error: string; status: number } {
  if (!isWritingField(input.field)) {
    return { ok: false, error: "That writing field is not supported.", status: 400 };
  }
  const limit = WRITING_FIELD_LIMITS[input.field];
  const text = (input.text ?? "").trim();
  const name = (input.name ?? "").trim();
  if (text.length > limit) {
    return { ok: false, error: "That text is too long to fix.", status: 400 };
  }
  if (name.length > 120) {
    return { ok: false, error: "That name is too long.", status: 400 };
  }
  if (!text && !name) {
    return {
      ok: false,
      error: "Add a name or some notes before asking AI to write.",
      status: 400,
    };
  }
  return {
    ok: true,
    field: input.field,
    text,
    name,
    mode: text ? "fix" : "draft",
  };
}

function fieldLabel(field: WritingField) {
  switch (field) {
    case "offering_description":
      return "a short description of this offering, not a greeting or hold message";
    case "business_about":
      return "a short About paragraph for the business";
    case "campaign_offer":
      return "a campaign offer the agent will read on a call";
    case "campaign_script":
      return "a short outbound campaign call script that says who is calling, the offer, and that they can ask not to be called";
  }
}

export function buildWritingPrompt(input: {
  field: WritingField;
  text: string;
  name: string;
  mode: "draft" | "fix";
}) {
  const limit = WRITING_FIELD_LIMITS[input.field];
  return [
    "You help a business owner write clear copy for a phone receptionist.",
    `Write ${fieldLabel(input.field)}.`,
    "Use plain English. Keep it short enough to say out loud.",
    "Do not write a greeting or hold message.",
    "Do not invent prices, discounts, hours, addresses, or promo codes.",
    "Keep every fact the owner already provided.",
    `Stay within ${limit} characters.`,
    "Return only the finished text, with no title or quotation marks.",
    input.name ? `Name or title: ${input.name}` : "",
    input.mode === "fix"
      ? `Fix this draft:\n${input.text}`
      : "Draft from the name. If the name is thin, write a simple factual line.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function fakeWritingWriter(prompt: string) {
  const name = prompt.match(/Name or title: (.+)/)?.[1]?.trim();
  const draft = prompt.match(/Fix this draft:\n([\s\S]+)$/)?.[1]?.trim();
  if (draft) return draft.replace(/\s+/g, " ").trim();
  if (name) return `${name}. Ask us for the details.`;
  return "Ask us for the details.";
}

export async function geminiWritingWriter(apiKey: string): Promise<WritingWriter> {
  const ai = new GoogleGenAI({ apiKey });
  return async (prompt: string) => {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    });
    return response.text?.trim() ?? "";
  };
}

export function writingWriterFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): WritingWriter | null {
  if (env.WRITING_ASSIST_FAKE === "1") return fakeWritingWriter;
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return async (prompt: string) => {
    const writer = await geminiWritingWriter(apiKey);
    return writer(prompt);
  };
}

export async function assistWriting(
  input: WritingAssistInput,
  writer: WritingWriter,
): Promise<WritingAssistResult> {
  const parsed = parseWritingAssistInput(input);
  if (!parsed.ok) return parsed;
  try {
    const raw = await writer(buildWritingPrompt(parsed));
    const text = clip(raw, WRITING_FIELD_LIMITS[parsed.field]);
    if (!text) {
      return {
        ok: false,
        error: "AI could not write that just now.",
        status: 502,
      };
    }
    return { ok: true, text, mode: parsed.mode };
  } catch {
    return {
      ok: false,
      error: "AI could not write that just now.",
      status: 502,
    };
  }
}
