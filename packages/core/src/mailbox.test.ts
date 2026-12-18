import { afterEach, describe, expect, it, vi } from "vitest";
import { clearMailbox, lastAuthEmailTo, sendAuthEmail } from "./mailbox";

const originalKey = process.env.BREVO_API_KEY;
const originalFrom = process.env.AUTH_EMAIL_FROM;

function restoreEnv() {
  if (originalKey === undefined) delete process.env.BREVO_API_KEY;
  else process.env.BREVO_API_KEY = originalKey;
  if (originalFrom === undefined) delete process.env.AUTH_EMAIL_FROM;
  else process.env.AUTH_EMAIL_FROM = originalFrom;
}

afterEach(() => {
  restoreEnv();
  clearMailbox();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sendAuthEmail", () => {
  it("keeps the message for local lookup when Brevo is not configured", async () => {
    delete process.env.BREVO_API_KEY;
    delete process.env.AUTH_EMAIL_FROM;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      url: "http://localhost:3000/api/auth/verify-email?token=abc",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(lastAuthEmailTo("owner@example.test", "verification")?.url).toContain(
      "token=abc",
    );
  });

  it("logs a production error instead of calling Brevo when mail is not configured", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    delete process.env.BREVO_API_KEY;
    delete process.env.AUTH_EMAIL_FROM;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await sendAuthEmail({
        to: "owner@example.test",
        subject: "Verify your Ello email",
        text: "Confirm your email",
        kind: "verification",
      });
    } finally {
      process.env.NODE_ENV = previous;
    }

    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      "[auth-email] Message was not sent",
      expect.objectContaining({ reason: "BREVO_API_KEY is missing" }),
    );
  });

  it("does not call Brevo with a .local sender", async () => {
    process.env.BREVO_API_KEY = "xkeysib-test";
    process.env.AUTH_EMAIL_FROM = "Ello <noreply@ello.local>";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts to Brevo with a quoted key and a verified from address", async () => {
    process.env.BREVO_API_KEY = '"xkeysib-test"';
    process.env.AUTH_EMAIL_FROM = '"Ello <noreply@mail.example>"';
    const fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      url: "https://ello.example/api/auth/verify-email?token=abc&callbackURL=%2Fdashboard",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(new Headers(init.headers).get("api-key")).toBe("xkeysib-test");
    const body = JSON.parse(String(init.body));
    expect(body.sender).toEqual({
      name: "Ello",
      email: "noreply@mail.example",
    });
    expect(body.to).toEqual([{ email: "owner@example.test" }]);
    expect(body.textContent).toBe("Confirm your email");
    expect(body.htmlContent).toContain("token=abc&amp;callbackURL=%2Fdashboard");
  });

  it("still resolves when Brevo rejects the message", async () => {
    process.env.BREVO_API_KEY = "xkeysib-test";
    process.env.AUTH_EMAIL_FROM = "Ello <noreply@mail.example>";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("sender is not valid", { status: 400 })),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const sent = await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(sent.to).toBe("owner@example.test");
    expect(error).toHaveBeenCalled();
  });
});
