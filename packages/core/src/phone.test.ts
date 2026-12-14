import { describe, expect, it } from "vitest";
import { parseUsE164 } from "./phone";
import { isSpeakableReference, makeSpeakableReference, SPEAKABLE_CHARSET } from "./reference";

describe("parseUsE164", () => {
  it("accepts 10-digit, 11-digit, and +1 forms", () => {
    expect(parseUsE164("5125550142")).toEqual({ ok: true, e164: "+15125550142" });
    expect(parseUsE164("1 (512) 555-0142")).toEqual({ ok: true, e164: "+15125550142" });
    expect(parseUsE164("+1 512-555-0142")).toEqual({ ok: true, e164: "+15125550142" });
  });

  it("rejects non-US and short numbers", () => {
    expect(parseUsE164("+442071234567").ok).toBe(false);
    expect(parseUsE164("5550142").ok).toBe(false);
    expect(parseUsE164("").ok).toBe(false);
  });
});

describe("speakable references", () => {
  it("never uses 0, O, 1, I, or L", () => {
    for (let i = 0; i < 40; i += 1) {
      const token = makeSpeakableReference();
      expect(isSpeakableReference(token)).toBe(true);
      expect(token).not.toMatch(/[01IOL]/);
    }
    expect(SPEAKABLE_CHARSET).not.toMatch(/[01IOL]/);
  });
});
