import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(repoRoot, ".env") });

export function shouldMigrateOnBuild(env = process.env) {
  return env.VERCEL_ENV === "production";
}

export function productionMigrateEnvError(env = process.env) {
  if (env.DIRECT_URL || env.DATABASE_URL) return null;
  return "Vercel production builds need DIRECT_URL or DATABASE_URL so migrations can run.";
}

function run() {
  if (!shouldMigrateOnBuild()) {
    console.log(
      "Skipping database migrations because this is not a Vercel production build.",
    );
    return 0;
  }

  const error = productionMigrateEnvError();
  if (error) {
    console.error(error);
    return 1;
  }

  if (!process.env.DIRECT_URL) {
    console.warn(
      "DIRECT_URL is unset; Prisma Migrate will use DATABASE_URL. Prefer the direct database URL for migrations.",
    );
  }

  console.log("Applying pending database migrations for the production deploy.");
  const result = spawnSync("npm", ["run", "db:deploy"], {
    cwd: repoRoot,
    stdio: "inherit",
    env: process.env,
  });
  return result.status === 0 ? 0 : (result.status ?? 1);
}

const invokedDirectly =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  process.exit(run());
}
