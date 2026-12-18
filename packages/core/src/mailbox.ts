export type AuthEmailKind =
  | "verification"
  | "reset"
  | "invitation"
  | "other";

export type AuthEmail = {
  to: string;
  subject: string;
  url?: string;
  text: string;
  kind: AuthEmailKind;
  sentAt: Date;
};

import { appendFileSync, existsSync, readFileSync } from "node:fs";

const mailbox: AuthEmail[] = [];

function mailboxFile() {
  return process.env.AUTH_MAILBOX_FILE?.trim() || "";
}

function readEnv(name: string) {
  const raw = process.env[name];
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function senderAddress(from: string) {
  const wrapped = from.match(/<([^>]+)>\s*$/);
  return (wrapped?.[1] ?? from).trim();
}

function parseSender(from: string) {
  const wrapped = from.match(/^(.*?)\s*<([^>]+)>\s*$/);
  if (!wrapped) return { email: from.trim() };
  const name = wrapped[1].trim().replace(/^["']|["']$/g, "");
  const email = wrapped[2].trim();
  return name ? { name, email } : { email };
}

/** Localhost and `.local` senders are not deliverable. */
function canDeliverFrom(from: string) {
  const address = senderAddress(from);
  const at = address.lastIndexOf("@");
  if (at <= 0 || at !== address.indexOf("@") || at === address.length - 1) {
    return false;
  }
  if (/\s/.test(address)) return false;
  const domain = address.slice(at + 1).toLowerCase();
  if (domain === "localhost" || domain.endsWith(".local")) return false;
  return domain.includes(".");
}

function persistEmail(email: AuthEmail) {
  const file = mailboxFile();
  if (!file) return;
  try {
    appendFileSync(/*turbopackIgnore: true*/ file,
      `${JSON.stringify({ ...email, sentAt: email.sentAt.toISOString() })}\n`,
    );
  } catch (error) {
    console.error("[auth-email] Could not persist the local mailbox", error);
  }
}

function emailsFromFile(): AuthEmail[] {
  const file = mailboxFile();
  if (!file || !existsSync(/*turbopackIgnore: true*/ file)) return [];
  return readFileSync(/*turbopackIgnore: true*/ file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const parsed = JSON.parse(line) as AuthEmail;
      return { ...parsed, sentAt: new Date(parsed.sentAt) };
    });
}

export function clearMailbox() {
  mailbox.length = 0;
}

export function capturedEmails() {
  return [...mailbox];
}

export function lastAuthEmailTo(to: string, kind?: AuthEmailKind) {
  const target = to.trim().toLowerCase();
  const all = [...emailsFromFile(), ...mailbox];
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const email = all[i];
    if (email.to.toLowerCase() !== target) continue;
    if (kind && email.kind !== kind) continue;
    return email;
  }
  return null;
}

function kindFromSubject(subject: string): AuthEmailKind {
  const lower = subject.toLowerCase();
  if (lower.includes("verify") || lower.includes("confirm")) return "verification";
  if (lower.includes("reset") || lower.includes("password")) return "reset";
  if (lower.includes("invit")) return "invitation";
  return "other";
}

function appBaseUrl() {
  return (
    process.env.BETTER_AUTH_URL?.replace(/\/$/, "") || "http://localhost:3000"
  );
}

export async function lookupAuthEmail(to: string, kind?: AuthEmailKind) {
  const captured = lastAuthEmailTo(to, kind);
  if (captured) return captured;

  const { prisma } = await import("@ello/db");
  const email = to.trim().toLowerCase();

  if (!kind || kind === "invitation") {
    const invite = await prisma.invitation.findFirst({
      where: { email, status: "pending" },
      orderBy: { createdAt: "desc" },
    });
    if (invite) {
      return {
        to: invite.email,
        subject: "Join a business on Ello",
        url: `${appBaseUrl()}/invite/accept?id=${encodeURIComponent(invite.id)}`,
        text: invite.id,
        kind: "invitation" as const,
        sentAt: invite.createdAt,
      };
    }
    if (kind === "invitation") return null;
  }

  const record = await prisma.verification.findFirst({
    where: { identifier: email },
    orderBy: { createdAt: "desc" },
  });
  if (!record) return null;

  const path =
    kind === "reset" || record.identifier === email
      ? kind === "reset"
        ? "/reset-password"
        : "/api/auth/verify-email"
      : "/api/auth/verify-email";
  const url = `${appBaseUrl()}${path}?token=${encodeURIComponent(record.value)}`;
  return {
    to: email,
    subject: kind === "reset" ? "Reset your Ello password" : "Verify your Ello email",
    url,
    text: record.value,
    kind: kind ?? "verification",
    sentAt: record.createdAt ?? new Date(),
  };
}

export async function sendAuthEmail(input: {
  to: string;
  subject: string;
  url?: string;
  text: string;
  html?: string;
  kind?: AuthEmailKind;
}) {
  const email: AuthEmail = {
    to: input.to.trim(),
    subject: input.subject,
    url: input.url,
    text: input.text,
    kind: input.kind ?? kindFromSubject(input.subject),
    sentAt: new Date(),
  };
  mailbox.push(email);
  persistEmail(email);

  if (process.env.NODE_ENV !== "production") {
    console.info("[auth-email]", {
      to: email.to,
      subject: email.subject,
      url: email.url,
      kind: email.kind,
    });
  }

  const apiKey = readEnv("BREVO_API_KEY");
  const from = readEnv("AUTH_EMAIL_FROM");
  if (!apiKey || !canDeliverFrom(from)) {
    if (process.env.NODE_ENV === "production") {
      console.error("[auth-email] Message was not sent", {
        to: email.to,
        subject: email.subject,
        reason: !apiKey
          ? "BREVO_API_KEY is missing"
          : "AUTH_EMAIL_FROM must be a sender verified in Brevo",
      });
    }
    return email;
  }

  const html =
    input.html ??
    `<p>${escapeHtml(email.text)}</p>${email.url ? `<p><a href="${escapeHtml(email.url)}">${escapeHtml(email.url)}</a></p>` : ""}`;

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: parseSender(from),
        to: [{ email: email.to }],
        subject: email.subject,
        htmlContent: html,
        textContent: email.text,
      }),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      console.error("[auth-email] Brevo rejected the message", {
        status: response.status,
        to: email.to,
        detail,
      });
    }
  } catch (error) {
    console.error("[auth-email] Brevo send failed", error);
  }

  return email;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
