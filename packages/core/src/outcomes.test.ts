import { describe, expect, it } from "vitest";
import { pickCallOutcome, redactSecrets } from "./outcomes";

describe("call outcome precedence", () => {
  it("never downgrades BOOKED", () => {
    expect(pickCallOutcome("BOOKED", "MESSAGE_TAKEN")).toBe("BOOKED");
    expect(pickCallOutcome("BOOKED", "INFO")).toBe("BOOKED");
    expect(pickCallOutcome("BOOKED", "ABANDONED")).toBe("BOOKED");
    expect(pickCallOutcome("BOOKED", "FAILED")).toBe("BOOKED");
  });

  it("keeps MESSAGE_TAKEN over info or hang-up", () => {
    expect(pickCallOutcome("MESSAGE_TAKEN", "INFO")).toBe("MESSAGE_TAKEN");
    expect(pickCallOutcome("MESSAGE_TAKEN", "ABANDONED")).toBe("MESSAGE_TAKEN");
    expect(pickCallOutcome("MESSAGE_TAKEN", "BOOKED")).toBe("BOOKED");
  });

  it("promotes INFO over abandoned/failed", () => {
    expect(pickCallOutcome("IN_PROGRESS", "INFO")).toBe("INFO");
    expect(pickCallOutcome("INFO", "ABANDONED")).toBe("INFO");
    expect(pickCallOutcome("FAILED", "INFO")).toBe("INFO");
  });
});

describe("redactSecrets", () => {
  it("strips tokens and nested secrets from event payloads", () => {
    expect(
      redactSecrets({
        name: "create_booking",
        args: { customerName: "Sam", apiKey: "abc", nested: { token: "x" } },
      }),
    ).toEqual({
      name: "create_booking",
      args: { customerName: "Sam", apiKey: "[redacted]", nested: { token: "[redacted]" } },
    });
  });
});
