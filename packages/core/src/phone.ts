const DIGITS = /\D/g;

export type PhoneParseResult =
  | { ok: true; e164: string }
  | { ok: false; error: string };

/**
 * Parse a US (default region) phone number to E.164.
 * Accepts 10-digit national, 11-digit with leading 1, or +1XXXXXXXXXX.
 */
export function parseUsE164(input: string | null | undefined): PhoneParseResult {
  if (input == null) {
    return { ok: false, error: "Phone number is required." };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "Phone number is required." };
  }

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(DIGITS, "");

  if (hasPlus && !digits.startsWith("1")) {
    return { ok: false, error: "Only US phone numbers (+1) are supported." };
  }

  let national = digits;
  if (national.length === 11 && national.startsWith("1")) {
    national = national.slice(1);
  }

  if (national.length !== 10) {
    return { ok: false, error: "Enter a 10-digit US phone number." };
  }
  if (national.startsWith("0") || national.startsWith("1")) {
    return { ok: false, error: "Enter a valid US phone number." };
  }

  return { ok: true, e164: `+1${national}` };
}

export function formatUsNational(e164: string) {
  const digits = e164.replace(DIGITS, "");
  const national = digits.length === 11 ? digits.slice(1) : digits;
  if (national.length !== 10) return e164;
  return `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
}
