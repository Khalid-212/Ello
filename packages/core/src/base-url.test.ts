import { describe, expect, it } from "vitest";
import { appBaseUrl, trustedAppOrigins } from "./base-url";

describe("appBaseUrl", () => {
  it("uses BETTER_AUTH_URL locally", () => {
    expect(appBaseUrl({ BETTER_AUTH_URL: "http://localhost:3000/" })).toBe(
      "http://localhost:3000",
    );
    expect(appBaseUrl({})).toBe("http://localhost:3000");
  });

  it("uses an explicit public BETTER_AUTH_URL on Vercel", () => {
    expect(
      appBaseUrl({
        VERCEL: "1",
        VERCEL_ENV: "production",
        BETTER_AUTH_URL: "https://app.ello.example",
        VERCEL_PROJECT_PRODUCTION_URL: "ello-murex.vercel.app",
      }),
    ).toBe("https://app.ello.example");
  });

  it("ignores a localhost BETTER_AUTH_URL on Vercel production", () => {
    expect(
      appBaseUrl({
        VERCEL: "1",
        VERCEL_ENV: "production",
        BETTER_AUTH_URL: '"http://localhost:3000"',
        VERCEL_PROJECT_PRODUCTION_URL: "ello-murex.vercel.app",
        VERCEL_URL: "ello-abc123.vercel.app",
      }),
    ).toBe("https://ello-murex.vercel.app");
  });

  it("uses the production domain when BETTER_AUTH_URL is unset", () => {
    expect(
      appBaseUrl({
        VERCEL: "1",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "ello-murex.vercel.app",
      }),
    ).toBe("https://ello-murex.vercel.app");
  });

  it("uses the branch URL on preview deploys", () => {
    expect(
      appBaseUrl({
        VERCEL: "1",
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: "ello-git-feature.vercel.app",
        VERCEL_URL: "ello-abc123.vercel.app",
      }),
    ).toBe("https://ello-git-feature.vercel.app");
  });
});

describe("trustedAppOrigins", () => {
  it("trusts the production, branch, and deployment hosts on Vercel", () => {
    expect(
      trustedAppOrigins({
        VERCEL: "1",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "ello-murex.vercel.app",
        VERCEL_URL: "ello-abc123.vercel.app",
      }),
    ).toEqual(["https://ello-murex.vercel.app", "https://ello-abc123.vercel.app"]);
  });

  it("trusts only the configured URL locally", () => {
    expect(trustedAppOrigins({ BETTER_AUTH_URL: "http://localhost:3000" })).toEqual([
      "http://localhost:3000",
    ]);
  });
});
