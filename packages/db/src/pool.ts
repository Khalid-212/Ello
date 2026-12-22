import type { PoolConfig } from "pg";

const PRISMA_POSTGRES_DIRECT_HOST = "db.prisma.io";
const PRISMA_POSTGRES_POOLED_HOST = "pooled.db.prisma.io";

/**
 * Prisma Postgres application traffic belongs on the pooled host.
 * `db.prisma.io` is the direct host and is capped at 45 connections on Free/Starter.
 */
export function runtimeDatabaseUrl(databaseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    return databaseUrl;
  }

  if (parsed.hostname !== PRISMA_POSTGRES_DIRECT_HOST) {
    return databaseUrl;
  }

  parsed.hostname = PRISMA_POSTGRES_POOLED_HOST;
  return parsed.toString();
}

export function isServerlessRuntime(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.VERCEL === "1";
}

export function prismaPoolConfig(
  databaseUrl: string,
  env: NodeJS.ProcessEnv = process.env,
): PoolConfig {
  const serverless = isServerlessRuntime(env);
  return {
    connectionString: runtimeDatabaseUrl(databaseUrl),
    // node-postgres defaults to 10. Each Vercel isolate opens its own pool.
    max: serverless ? 1 : 10,
    idleTimeoutMillis: serverless ? 5_000 : 10_000,
    allowExitOnIdle: serverless,
  };
}
