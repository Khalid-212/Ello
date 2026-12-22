import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prismaPoolConfig, runtimeDatabaseUrl } from "./pool";

describe("runtimeDatabaseUrl", () => {
  it("moves Prisma Postgres application traffic onto the pooled host", () => {
    assert.equal(
      runtimeDatabaseUrl(
        "postgres://USER:p%40ss@db.prisma.io:5432/postgres?sslmode=require",
      ),
      "postgres://USER:p%40ss@pooled.db.prisma.io:5432/postgres?sslmode=require",
    );
  });

  it("leaves an already pooled Prisma Postgres URL unchanged", () => {
    const pooled =
      "postgres://USER:PASSWORD@pooled.db.prisma.io:5432/postgres?sslmode=require";
    assert.equal(runtimeDatabaseUrl(pooled), pooled);
  });

  it("leaves local and other hosted Postgres URLs unchanged", () => {
    const local = "postgresql://ello:ello@127.0.0.1:5439/ello";
    const neon =
      "postgresql://USER:PASSWORD@ep-example-pooler.us-east-1.aws.neon.tech/ello?sslmode=require";
    assert.equal(runtimeDatabaseUrl(local), local);
    assert.equal(runtimeDatabaseUrl(neon), neon);
  });
});

describe("prismaPoolConfig", () => {
  it("keeps a single connection on Vercel", () => {
    const config = prismaPoolConfig(
      "postgres://USER:PASSWORD@db.prisma.io:5432/postgres?sslmode=require",
      { VERCEL: "1" },
    );
    assert.equal(
      config.connectionString,
      "postgres://USER:PASSWORD@pooled.db.prisma.io:5432/postgres?sslmode=require",
    );
    assert.equal(config.max, 1);
    assert.equal(config.allowExitOnIdle, true);
  });

  it("keeps the default pool size outside serverless", () => {
    const config = prismaPoolConfig(
      "postgresql://ello:ello@127.0.0.1:5439/ello",
      {},
    );
    assert.equal(
      config.connectionString,
      "postgresql://ello:ello@127.0.0.1:5439/ello",
    );
    assert.equal(config.max, 10);
    assert.equal(config.allowExitOnIdle, false);
  });
});
