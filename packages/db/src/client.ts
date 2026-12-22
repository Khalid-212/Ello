import { PrismaPg } from "@prisma/adapter-pg";
import { loadDatabaseEnv } from "@ello/config";
import { PrismaClient } from "./generated/prisma/client";
import { prismaPoolConfig } from "./pool";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const { DATABASE_URL } = loadDatabaseEnv();
  const poolConfig = prismaPoolConfig(DATABASE_URL);
  if (poolConfig.connectionString !== DATABASE_URL) {
    console.warn(
      "[db] Runtime DATABASE_URL used the Prisma Postgres direct host; queries now go through pooled.db.prisma.io. Set DATABASE_URL to the pooled connection string.",
    );
  }
  const adapter = new PrismaPg(poolConfig);
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Next.js can evaluate this module in more than one server bundle. Cache the
// client on globalThis in every environment so those copies share one pool.
globalForPrisma.prisma = prisma;
