import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  productionMigrateEnvError,
  shouldMigrateOnBuild,
} from "./migrate-if-production.mjs";

const script = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "migrate-if-production.mjs",
);

function runScript(env) {
  return spawnSync(process.execPath, [script], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

describe("shouldMigrateOnBuild", () => {
  it("runs only for Vercel production", () => {
    assert.equal(shouldMigrateOnBuild({ VERCEL_ENV: "production" }), true);
    assert.equal(shouldMigrateOnBuild({ VERCEL_ENV: "preview" }), false);
    assert.equal(shouldMigrateOnBuild({ VERCEL_ENV: "development" }), false);
    assert.equal(shouldMigrateOnBuild({}), false);
  });
});

describe("productionMigrateEnvError", () => {
  it("requires a database URL", () => {
    assert.equal(
      productionMigrateEnvError({}),
      "Vercel production builds need DIRECT_URL or DATABASE_URL so migrations can run.",
    );
    assert.equal(
      productionMigrateEnvError({ DATABASE_URL: "postgresql://example" }),
      null,
    );
    assert.equal(
      productionMigrateEnvError({ DIRECT_URL: "postgresql://example" }),
      null,
    );
  });
});

describe("migrate-if-production script", () => {
  it("skips preview and local builds", () => {
    for (const env of [{}, { VERCEL_ENV: "preview" }]) {
      const result = runScript(env);
      assert.equal(result.status, 0);
      assert.match(result.stdout, /Skipping database migrations/);
    }
  });

  it("fails a production build with no database URL", () => {
    const result = runScript({
      VERCEL_ENV: "production",
      DIRECT_URL: "",
      DATABASE_URL: "",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /DIRECT_URL or DATABASE_URL/);
  });
});
