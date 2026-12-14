import { TZDate } from "@date-fns/tz";

export type Clock = {
  now: () => Date;
};

export const systemClock: Clock = {
  now: () => new Date(),
};

export const SLOT_INTERVALS = [10, 15, 20, 30, 60] as const;
export type SlotInterval = (typeof SLOT_INTERVALS)[number];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const US_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Boise",
  "America/Detroit",
  "America/Indiana/Indianapolis",
  "America/Kentucky/Louisville",
  "America/Puerto_Rico",
  "Pacific/Guam",
  "Pacific/Pago_Pago",
  "America/Adak",
  "America/Nome",
  "America/Juneau",
  "America/Sitka",
  "America/Yakutat",
  "America/Metlakatla",
] as const;

export type UsTimeZone = (typeof US_TIMEZONES)[number];

export function isValidTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function isUsTimeZone(value: string): value is UsTimeZone {
  return (US_TIMEZONES as readonly string[]).includes(value) && isValidTimeZone(value);
}

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isHhMm(value: string): boolean {
  return HH_MM.test(value);
}

export function parseTimeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(total: number) {
  const hours = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const minutes = (total % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function weekdayFromIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

export function addDaysIso(isoDate: string, days: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days, 12));
  return next.toISOString().slice(0, 10);
}

export function calendarDateInZone(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Interpret a civil date + wall-clock time in `timeZone`.
 * Returns null when that local time does not exist (DST spring-forward gap).
 */
export function zonedDateTime(
  timeZone: string,
  isoDate: string,
  hhmm: string,
): Date | null {
  if (!isIsoDate(isoDate) || !isHhMm(hhmm) || !isValidTimeZone(timeZone)) {
    return null;
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hours, minutes] = hhmm.split(":").map(Number);
  const tzDate = new TZDate(
    year,
    month - 1,
    day,
    hours,
    minutes,
    0,
    0,
    timeZone,
  );
  if (tzDate.getHours() !== hours || tzDate.getMinutes() !== minutes) {
    return null;
  }
  if (calendarDateInZone(tzDate, timeZone) !== isoDate) {
    return null;
  }
  return new Date(tzDate.getTime());
}

export function overlaps(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
) {
  return aStart < bEnd && bStart < aEnd;
}

export function formatWallClock(instant: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(instant);
}
