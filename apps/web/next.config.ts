import path from "node:path";
import type { NextConfig } from "next";
import dotenv from "dotenv";

const repoRoot = path.resolve(__dirname, "../..");
// Prefer the repo .env over a stale shell export so editing RETELL_* and restarting
// actually picks up the new values.
dotenv.config({ path: path.join(repoRoot, ".env"), override: true });

const nextConfig: NextConfig = {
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
