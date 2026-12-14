import { z } from "zod";
import { parseUsE164 } from "./phone";

export const FIELD_TYPES = [
  "TEXT",
  "PHONE",
  "EMAIL",
  "NUMBER",
  "SELECT",
  "DATE",
  "LONGTEXT",
] as const;

export type FieldTypeName = (typeof FIELD_TYPES)[number];

export type BookingFieldDef = {
  key: string;
  label: string;
  type: FieldTypeName;
  required: boolean;
  options: string[] | null;
  serviceId: string | null;
};

export type FieldErrorMap = Record<string, string>;

export type FieldValidationResult =
  | { ok: true; values: Record<string, string | number> }
  | { ok: false; code: "INVALID_FIELDS"; fields: FieldErrorMap };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asString(value: unknown): string | null {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function optionsOf(def: BookingFieldDef): string[] {
  return def.options ?? [];
}

export function toFieldDefs(
  defs: Array<{
    key: string;
    label: string;
    type: FieldTypeName;
    required: boolean;
    options: unknown;
    serviceId: string | null;
  }>,
): BookingFieldDef[] {
  return defs.map((def) => ({
    key: def.key,
    label: def.label,
    type: def.type,
    required: def.required,
    options: Array.isArray(def.options)
      ? def.options.filter((item): item is string => typeof item === "string")
      : null,
    serviceId: def.serviceId,
  }));
}

export function relevantFieldDefs(
  defs: BookingFieldDef[],
  serviceId?: string | null,
) {
  return defs.filter((def) => !def.serviceId || def.serviceId === serviceId);
}

export function fieldValuesSchema(defs: BookingFieldDef[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const def of defs) {
    let inner: z.ZodTypeAny;
    switch (def.type) {
      case "EMAIL":
        inner = z.string().email();
        break;
      case "NUMBER":
        inner = z.number().finite();
        break;
      case "DATE":
        inner = z.string().regex(ISO_DATE, "Use YYYY-MM-DD.");
        break;
      case "SELECT":
        inner =
          optionsOf(def).length > 0
            ? z.enum(optionsOf(def) as [string, ...string[]])
            : z.string().min(1);
        break;
      case "LONGTEXT":
        inner = z.string().trim().min(1).max(4000);
        break;
      case "PHONE":
        inner = z.string().min(1);
        break;
      default:
        inner = z.string().trim().min(1).max(500);
    }
    shape[def.key] = def.required ? inner : inner.optional();
  }
  return z.object(shape).passthrough();
}

export function validateFieldValues(
  defs: BookingFieldDef[],
  raw: Record<string, unknown> | null | undefined,
  serviceId?: string | null,
): FieldValidationResult {
  const relevant = relevantFieldDefs(defs, serviceId);
  const input = raw ?? {};
  const fields: FieldErrorMap = {};
  const values: Record<string, string | number> = {};

  for (const def of relevant) {
    const given = Object.hasOwn(input, def.key) ? input[def.key] : undefined;
    const empty =
      given === undefined ||
      given === null ||
      (typeof given === "string" && given.trim() === "");

    if (empty) {
      if (def.required) fields[def.key] = "required";
      continue;
    }

    switch (def.type) {
      case "TEXT": {
        const text = asString(given);
        if (!text || text.length > 500) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = text;
        break;
      }
      case "LONGTEXT": {
        const text = asString(given);
        if (!text || text.length > 4000) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = text;
        break;
      }
      case "EMAIL": {
        const text = asString(given);
        if (!text || !EMAIL.test(text)) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = text.toLowerCase();
        break;
      }
      case "PHONE": {
        const parsed = parseUsE164(asString(given));
        if (!parsed.ok) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = parsed.e164;
        break;
      }
      case "NUMBER": {
        const num =
          typeof given === "number" ? given : Number(asString(given));
        if (!Number.isFinite(num)) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = num;
        break;
      }
      case "DATE": {
        const text = asString(given);
        if (!text || !ISO_DATE.test(text)) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = text;
        break;
      }
      case "SELECT": {
        const text = asString(given);
        const opts = optionsOf(def);
        if (!text || (opts.length > 0 && !opts.includes(text))) {
          fields[def.key] = "invalid";
          break;
        }
        values[def.key] = text;
        break;
      }
      default:
        fields[def.key] = "invalid";
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, code: "INVALID_FIELDS", fields };
  }
  return { ok: true, values };
}

export function summarizeFieldValues(
  values: Record<string, unknown> | null | undefined,
) {
  if (!values) return "";
  return Object.entries(values)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" · ");
}
