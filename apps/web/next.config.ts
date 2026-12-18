import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import dotenv from "dotenv";

const repoRoot = path.resolve(__dirname, "../..");
// Prefer the repo .env over a stale shell export so editing RETELL_* and restarting
// actually picks up the new values.
dotenv.config({ path: path.join(repoRoot, ".env"), override: true });

/**
 * Vercel looks for `.next` in the project root. This project is still rooted
 * at the repo, so the build command runs from the root while `next build`
 * runs in `apps/web`. Write the output where that project root expects it.
 * If Root Directory is later set to `apps/web`, `/vercel/build` is the app
 * and the default `.next` is correct.
 */
function distDir() {
  if (process.env.VERCEL !== "1") return ".next";
  const projectRoot = "/vercel/build";
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
    ) as { name?: string };
    if (pkg.name === "ello") return "../../.next";
  } catch {
    // Not this build image, or the project root is already the web app.
  }
  return ".next";
}

const nextConfig: NextConfig = {
  distDir: distDir(),
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: [
    "@ello/core",
    "@ello/db",
    "@ello/config",
    "@date-fns/tz",
    "date-fns",
  ],
  serverExternalPackages: ["nodemailer"],
  outputFileTracingRoot: repoRoot,
  turbopack: {
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
