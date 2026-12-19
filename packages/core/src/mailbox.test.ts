import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearMailbox, lastAuthEmailTo, sendAuthEmail } from "./mailbox";

const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: (...args: unknown[]) => createTransport(...args),
  },
}));

const original = {
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  user: process.env.SMTP_USER,
  pass: process.env.SMTP_PASS,
  from: process.env.AUTH_EMAIL_FROM,
};

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeEach(() => {
  sendMail.mockReset();
  createTransport.mockClear();
  sendMail.mockResolvedValue({ messageId: "test", accepted: ["x"], rejected: [] });
});

afterEach(() => {
  restore("SMTP_HOST", original.host);
  restore("SMTP_PORT", original.port);
  restore("SMTP_USER", original.user);
  restore("SMTP_PASS", original.pass);
  restore("AUTH_EMAIL_FROM", original.from);
  clearMailbox();
  vi.restoreAllMocks();
});

describe("sendAuthEmail", () => {
  it("keeps the message for local lookup when SMTP is not configured", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.AUTH_EMAIL_FROM;

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      url: "http://localhost:3000/api/auth/verify-email?token=abc",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(createTransport).not.toHaveBeenCalled();
    expect(lastAuthEmailTo("owner@example.test", "verification")?.url).toContain(
      "token=abc",
    );
  });

  it("logs a production error instead of sending when SMTP is not configured", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.AUTH_EMAIL_FROM;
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

    expect(createTransport).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      "[auth-email] Message was not sent",
      expect.objectContaining({ reason: "SMTP_USER and SMTP_PASS are required" }),
    );
  });

  it("does not send Gmail SMTP when From is a different address", async () => {
    process.env.SMTP_USER = "owner@gmail.com";
    process.env.SMTP_PASS = "app-password";
    process.env.AUTH_EMAIL_FROM = "Ello <other@gmail.com>";
    delete process.env.SMTP_HOST;

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(createTransport).not.toHaveBeenCalled();
  });

  it("does not send with a .local sender", async () => {
    process.env.SMTP_USER = "owner@gmail.com";
    process.env.SMTP_PASS = "app-password";
    process.env.AUTH_EMAIL_FROM = "Ello <noreply@ello.local>";

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(createTransport).not.toHaveBeenCalled();
  });

  it("sends through Gmail SMTP with a quoted app password", async () => {
    process.env.SMTP_USER = '"owner@gmail.com"';
    process.env.SMTP_PASS = '"abcd efgh ijkl mnop"';
    process.env.AUTH_EMAIL_FROM = '"Ello <owner@gmail.com>"';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;

    await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      url: "https://ello.example/api/auth/verify-email?token=abc&callbackURL=%2Fdashboard",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: { user: "owner@gmail.com", pass: "abcdefghijklmnop" },
    });
    expect(sendMail).toHaveBeenCalledOnce();
    const message = sendMail.mock.calls[0]?.[0] as {
      from: string;
      to: string;
      html: string;
      text: string;
    };
    expect(message.from).toBe("Ello <owner@gmail.com>");
    expect(message.to).toBe("owner@example.test");
    expect(message.text).toBe("Confirm your email");
    expect(message.html).toContain("token=abc&amp;callbackURL=%2Fdashboard");
  });

  it("still resolves when SMTP rejects the message", async () => {
    process.env.SMTP_USER = "owner@gmail.com";
    process.env.SMTP_PASS = "app-password";
    process.env.AUTH_EMAIL_FROM = "Ello <owner@gmail.com>";
    sendMail.mockRejectedValue(new Error("Invalid login"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const sent = await sendAuthEmail({
      to: "owner@example.test",
      subject: "Verify your Ello email",
      text: "Confirm your email",
      kind: "verification",
    });

    expect(sent.to).toBe("owner@example.test");
    expect(error).toHaveBeenCalledWith("[auth-email] SMTP send failed", "Invalid login");
  });
});
