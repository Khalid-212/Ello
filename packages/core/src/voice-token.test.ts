import { describe, expect, it } from "vitest";
import { signVoiceToken, verifyVoiceToken } from "./voice-token";

const SECRET = "test-secret-at-least-32-characters-long";

describe("voice call tokens", () => {
  it("round-trips a signed browser token", () => {
    const token = signVoiceToken(
      {
        callId: "call_1",
        businessId: "biz_1",
        source: "WEB_TEST",
        language: "en",
      },
      SECRET,
      60,
    );
    expect(verifyVoiceToken(token, SECRET)).toMatchObject({
      callId: "call_1",
      businessId: "biz_1",
      source: "WEB_TEST",
      language: "en",
    });
  });

  it("rejects a tampered token", () => {
    const token = signVoiceToken(
      {
        callId: "call_1",
        businessId: "biz_1",
        source: "WEB_TEST",
        language: "en",
      },
      SECRET,
    );
    expect(verifyVoiceToken(`${token}x`, SECRET)).toBeNull();
    expect(verifyVoiceToken(token, `${SECRET}nope-not-the-same-secret!!!!`)).toBeNull();
  });

  it("issues a short-lived phone token", () => {
    const token = signVoiceToken(
      {
        callId: "call_2",
        businessId: "biz_1",
        source: "PHONE",
        language: "en",
      },
      SECRET,
    );
    const payload = verifyVoiceToken(token, SECRET);
    expect(payload?.source).toBe("PHONE");
    expect(payload && payload.exp - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(
      60,
    );
  });
});
