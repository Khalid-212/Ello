import { z } from "zod";

const nodeEnv = z.enum(["development", "test", "production"]).optional();

const databaseSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1).optional(),
  NODE_ENV: nodeEnv,
});

const appSchema = databaseSchema.extend({
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().optional(),
  AUTH_EMAIL_FROM: z.string().min(1).optional(),
  AUTH_MAILBOX: z.string().optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  VOICE_GATEWAY_URL: z.string().url().optional(),
  VOICE_GATEWAY_SECRET: z.string().min(32).optional(),
  VOICE_GATEWAY_PORT: z.coerce.number().int().positive().optional(),
  VOICE_PUBLIC_WS_URL: z.string().url().optional(),
  TELNYX_API_KEY: z.string().min(1).optional(),
  TELNYX_PUBLIC_KEY: z.string().min(1).optional(),
  TELNYX_CONNECTION_ID: z.string().min(1).optional(),
  TELEPHONY_FAKE: z.string().optional(),
  RETELL_API_KEY: z.string().min(1).optional(),
  /** Optional. Use when the webhook-badge key differs from RETELL_API_KEY. */
  RETELL_WEBHOOK_API_KEY: z.string().min(1).optional(),
  RETELL_PUBLIC_BASE_URL: z.string().url().optional(),
  RETELL_VOICE_ID: z.string().min(1).optional(),
  RETELL_LLM_MODEL: z.string().min(1).optional(),
});

export type DatabaseEnv = z.infer<typeof databaseSchema>;
export type AppEnv = z.infer<typeof appSchema>;

function formatZodError(error: z.ZodError) {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
}

export function loadDatabaseEnv(
  env: NodeJS.ProcessEnv = process.env,
): DatabaseEnv {
  const parsed = databaseSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid database environment: ${formatZodError(parsed.error)}`);
  }
  return {
    ...parsed.data,
    DIRECT_URL: parsed.data.DIRECT_URL ?? parsed.data.DATABASE_URL,
  };
}

export function loadAppEnv(env: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = appSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid application environment: ${formatZodError(parsed.error)}`);
  }
  return {
    ...parsed.data,
    DIRECT_URL: parsed.data.DIRECT_URL ?? parsed.data.DATABASE_URL,
  };
}
