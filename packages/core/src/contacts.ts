import { prisma } from "@ello/db";
import { parseUsE164 } from "./phone";
import { tenantWhere, type TenantContext } from "./tenancy";

/** Texta → Ello CSV columns (header row, case-insensitive). */
export const TEXTA_CSV_COLUMNS = {
  phone: ["phone", "phone_number", "mobile", "e164"],
  name: ["name", "full_name", "fullname", "contact_name"],
  consent: ["consent_outbound_voice", "consent", "outbound_consent"],
  consentAt: ["consent_at", "consent_date", "granted_at"],
  externalId: ["external_id", "texta_id", "id"],
  tags: ["tags", "tag"],
} as const;

export type ParsedContactRow = {
  phoneE164: string;
  fullName: string | null;
  consentOutboundVoice: boolean;
  consentAt: Date | null;
  externalId: string | null;
  tags: string[];
  line: number;
};

export type ContactImportRowError = {
  line: number;
  message: string;
};

export type ContactImportResult = {
  imported: number;
  updated: number;
  skipped: number;
  consentsGranted: number;
  errors: ContactImportRowError[];
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

function findColumn(
  headers: string[],
  aliases: readonly string[],
): number | null {
  for (const alias of aliases) {
    const index = headers.indexOf(alias);
    if (index >= 0) return index;
  }
  return null;
}

function parseYesNo(value: string | undefined): boolean | null {
  if (value == null || !value.trim()) return null;
  const normalized = value.trim().toLowerCase();
  if (["yes", "y", "true", "1", "granted"].includes(normalized)) return true;
  if (["no", "n", "false", "0", "denied"].includes(normalized)) return false;
  return null;
}

function parseConsentDate(value: string | undefined): Date | null {
  if (!value?.trim()) return null;
  const parsed = new Date(value.trim());
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

/**
 * Parses a Texta-style contacts CSV.
 * Required: a phone column. Consent is optional; rows without consent still
 * import, but outbound campaigns will refuse them until consent is recorded.
 */
export function parseTextaContactsCsv(csv: string): {
  rows: ParsedContactRow[];
  errors: ContactImportRowError[];
} {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: [{ line: 1, message: "CSV is empty." }] };
  }

  const headers = splitCsvLine(lines[0]!).map(normalizeHeader);
  const phoneCol = findColumn(headers, TEXTA_CSV_COLUMNS.phone);
  if (phoneCol == null) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message:
            "Missing phone column. Use phone, phone_number, mobile, or e164.",
        },
      ],
    };
  }

  const nameCol = findColumn(headers, TEXTA_CSV_COLUMNS.name);
  const consentCol = findColumn(headers, TEXTA_CSV_COLUMNS.consent);
  const consentAtCol = findColumn(headers, TEXTA_CSV_COLUMNS.consentAt);
  const externalIdCol = findColumn(headers, TEXTA_CSV_COLUMNS.externalId);
  const tagsCol = findColumn(headers, TEXTA_CSV_COLUMNS.tags);

  const rows: ParsedContactRow[] = [];
  const errors: ContactImportRowError[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const lineNumber = i + 1;
    const cells = splitCsvLine(lines[i]!);
    const phoneRaw = cells[phoneCol] ?? "";
    const phone = parseUsE164(phoneRaw);
    if (!phone.ok) {
      errors.push({ line: lineNumber, message: phone.error });
      continue;
    }

    const consentParsed =
      consentCol == null ? null : parseYesNo(cells[consentCol]);
    if (consentCol != null && cells[consentCol]?.trim() && consentParsed == null) {
      errors.push({
        line: lineNumber,
        message: "consent_outbound_voice must be yes or no.",
      });
      continue;
    }

    const name =
      nameCol == null ? null : (cells[nameCol]?.trim() || null);
    const tagsRaw = tagsCol == null ? "" : (cells[tagsCol] ?? "");
    const tags = tagsRaw
      .split(/[|;]/)
      .map((tag) => tag.trim())
      .filter(Boolean);

    rows.push({
      phoneE164: phone.e164,
      fullName: name,
      consentOutboundVoice: consentParsed === true,
      consentAt:
        consentAtCol == null
          ? null
          : parseConsentDate(cells[consentAtCol]),
      externalId:
        externalIdCol == null
          ? null
          : (cells[externalIdCol]?.trim() || null),
      tags,
      line: lineNumber,
    });
  }

  return { rows, errors };
}

export async function importTextaContacts(
  ctx: TenantContext,
  csv: string,
): Promise<ContactImportResult> {
  const { rows, errors } = parseTextaContactsCsv(csv);
  let imported = 0;
  let updated = 0;
  let consentsGranted = 0;

  for (const row of rows) {
    const existing = await prisma.contact.findUnique({
      where: {
        businessId_phoneE164: {
          businessId: ctx.businessId,
          phoneE164: row.phoneE164,
        },
      },
    });

    const contact = await prisma.contact.upsert({
      where: {
        businessId_phoneE164: {
          businessId: ctx.businessId,
          phoneE164: row.phoneE164,
        },
      },
      create: {
        businessId: ctx.businessId,
        phoneE164: row.phoneE164,
        fullName: row.fullName,
        source: "TEXTA_CSV",
        externalId: row.externalId,
        tags: row.tags.length > 0 ? row.tags : undefined,
      },
      update: {
        fullName: row.fullName ?? undefined,
        externalId: row.externalId ?? undefined,
        tags: row.tags.length > 0 ? row.tags : undefined,
        source: "TEXTA_CSV",
      },
    });

    if (existing) updated += 1;
    else imported += 1;

    if (row.consentOutboundVoice) {
      await prisma.consentRecord.create({
        data: {
          businessId: ctx.businessId,
          contactId: contact.id,
          channel: "OUTBOUND_VOICE",
          grantedAt: row.consentAt ?? new Date(),
          source: "texta_csv",
          evidence: `csv line ${row.line}`,
        },
      });
      consentsGranted += 1;
    }
  }

  return {
    imported,
    updated,
    skipped: errors.length,
    consentsGranted,
    errors,
  };
}

export async function listContacts(ctx: TenantContext, take = 100) {
  return prisma.contact.findMany({
    where: tenantWhere(ctx),
    include: {
      consents: {
        where: { revokedAt: null, channel: "OUTBOUND_VOICE" },
        orderBy: { grantedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function countContacts(ctx: TenantContext) {
  return prisma.contact.count({ where: tenantWhere(ctx) });
}

export async function addDncEntry(
  ctx: TenantContext,
  phoneInput: string,
  reason?: string,
) {
  const phone = parseUsE164(phoneInput);
  if (!phone.ok) throw new Error(phone.error);
  return prisma.dncEntry.upsert({
    where: {
      businessId_phoneE164: {
        businessId: ctx.businessId,
        phoneE164: phone.e164,
      },
    },
    create: {
      businessId: ctx.businessId,
      phoneE164: phone.e164,
      reason: reason?.trim() || null,
    },
    update: {
      reason: reason?.trim() || null,
    },
  });
}

export async function isOnDnc(ctx: TenantContext, phoneE164: string) {
  const entry = await prisma.dncEntry.findUnique({
    where: {
      businessId_phoneE164: {
        businessId: ctx.businessId,
        phoneE164,
      },
    },
  });
  return Boolean(entry);
}

export async function hasOutboundVoiceConsent(
  ctx: TenantContext,
  contactId: string,
) {
  const consent = await prisma.consentRecord.findFirst({
    where: {
      businessId: ctx.businessId,
      contactId,
      channel: "OUTBOUND_VOICE",
      revokedAt: null,
    },
    orderBy: { grantedAt: "desc" },
  });
  return Boolean(consent);
}

/** TCPA-style window. Campaigns can narrow this; they cannot widen it. */
export const OUTBOUND_HOUR_MIN = 8;
export const OUTBOUND_HOUR_MAX = 21;

export function clampCallingWindow(startHour: number, endHour: number) {
  const start = Math.min(
    OUTBOUND_HOUR_MAX - 1,
    Math.max(OUTBOUND_HOUR_MIN, Math.trunc(startHour)),
  );
  const end = Math.min(
    OUTBOUND_HOUR_MAX,
    Math.max(start + 1, Math.trunc(endHour)),
  );
  return { startHour: start, endHour: end };
}

export function localHour(now: Date, timeZone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  return hour === 24 ? 0 : hour;
}

/**
 * Compliance gate for a single dial. Callers must pass this before any
 * outbound dialer is invoked. Live dialing stays separately gated.
 */
export async function canPlaceOutboundCall(
  ctx: TenantContext,
  contactId: string,
  now = new Date(),
  timeZone = "America/Chicago",
  window?: { startHour: number; endHour: number },
) {
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, ...tenantWhere(ctx) },
  });
  if (!contact) {
    return { ok: false as const, reason: "Contact not found." };
  }
  if (await isOnDnc(ctx, contact.phoneE164)) {
    return { ok: false as const, reason: "Number is on the DNC list." };
  }
  if (!(await hasOutboundVoiceConsent(ctx, contact.id))) {
    return {
      ok: false as const,
      reason: "No outbound voice consent on file.",
    };
  }
  const allowed = clampCallingWindow(
    window?.startHour ?? OUTBOUND_HOUR_MIN,
    window?.endHour ?? OUTBOUND_HOUR_MAX,
  );
  const hour = localHour(now, timeZone);
  if (hour < allowed.startHour || hour >= allowed.endHour) {
    return {
      ok: false as const,
      reason: "Outside local calling hours (8am–9pm).",
    };
  }
  return { ok: true as const, contact };
}
