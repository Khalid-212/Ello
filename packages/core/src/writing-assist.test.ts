import { afterEach, describe, expect, it } from "vitest";
import {
  allowWritingAssist,
  assistWriting,
  canAssistWriting,
  fakeWritingWriter,
  parseWritingAssistInput,
  resetWritingAssistRateLimit,
  WRITING_ASSIST_RATE_LIMIT,
} from "./writing-assist";

afterEach(() => {
  resetWritingAssistRateLimit();
});

describe("writing assist", () => {
  it("rejects an unknown field and an empty draft without a name", () => {
    expect(parseWritingAssistInput({ field: "csv", text: "hello" }).ok).toBe(
      false,
    );
    expect(
      parseWritingAssistInput({ field: "offering_description", text: "  " }),
    ).toMatchObject({ ok: false, status: 400 });
  });

  it("drafts from a name and fixes existing text", async () => {
    const draft = await assistWriting(
      { field: "offering_description", name: "Kids cut" },
      fakeWritingWriter,
    );
    expect(draft).toMatchObject({
      ok: true,
      mode: "draft",
      text: "Kids cut. Ask us for the details.",
    });

    const fix = await assistWriting(
      {
        field: "campaign_offer",
        name: "Spring cut",
        text: "20% off a first cut",
      },
      fakeWritingWriter,
    );
    expect(fix).toMatchObject({
      ok: true,
      mode: "fix",
      text: "20% off a first cut",
    });
  });

  it("lets staff neither draft nor fix, and lets onboarding write About only", () => {
    expect(canAssistWriting("staff", "offering_description")).toBe(false);
    expect(canAssistWriting("owner", "campaign_offer")).toBe(true);
    expect(canAssistWriting(null, "business_about")).toBe(true);
    expect(canAssistWriting(null, "campaign_offer")).toBe(false);
  });

  it("rate-limits a signed-in user", () => {
    for (let i = 0; i < WRITING_ASSIST_RATE_LIMIT.max; i += 1) {
      expect(allowWritingAssist("user-1")).toBe(true);
    }
    expect(allowWritingAssist("user-1")).toBe(false);
    expect(allowWritingAssist("user-2")).toBe(true);
  });
});
