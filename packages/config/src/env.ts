import { z } from "zod";

const nodeEnv = z.enum(["development", "test", "production"]).optional();

const databaseSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1).optional(),
  NODE_ENV: nodeEnv,
});

const appSchema = databaseSchema.extend({
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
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
