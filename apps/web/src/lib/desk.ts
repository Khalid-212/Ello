/** Compact single-line timestamp for table cells (avoids weekday wrap). */
export function formatWhen(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

/** Longer form for detail headers. */
export function formatWhenLong(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

export function statusClass(value: string) {
  switch (value) {
    case "BOOKED":
    case "CONFIRMED":
    case "COMPLETED":
    case "DONE":
      return "tag-booked";
    case "MESSAGE_TAKEN":
    case "PENDING":
    case "OPEN":
      return "tag-warn";
    case "INFO":
      return "tag-info";
    case "IN_PROGRESS":
      return "tag-live";
    case "FAILED":
    case "ABANDONED":
    case "CANCELLED":
    case "NO_SHOW":
      return "tag-fail";
    default:
      return "tag-muted";
  }
}

export function displayLabel(value: string) {
  const labels: Record<string, string> = {
    BOOKED: "Booked",
    MESSAGE_TAKEN: "Message",
    INFO: "Answered",
    IN_PROGRESS: "In progress",
    ABANDONED: "Hung up",
    FAILED: "Failed",
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    CANCELLED: "Cancelled",
    COMPLETED: "Completed",
    NO_SHOW: "No-show",
    BLOCKED: "Blocked",
    OPEN: "Needs you",
    DONE: "Done",
    PHONE: "Phone",
    WEB_TEST: "Web test",
    STAFF: "Staff",
  };
  return labels[value] ?? value;
}

export function formatPhone(value: string | null | undefined) {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  const national =
    digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (national.length === 10) {
    return `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  }
  return value;
}

export function formatSummary(text: string, timeZone: string) {
  return text.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, (iso) =>
    formatWhen(new Date(iso), timeZone),
  );
}

export function fieldSummary(values: unknown) {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return "—";
  }
  const record = values as Record<string, unknown>;
  const registration = record.vehicle_registration;
  if (typeof registration === "string" && registration.trim()) {
    return registration;
  }
  const parts = Object.values(record)
    .filter((value) => value != null && String(value).trim() !== "")
    .map((value) => String(value));
  return parts.join(" · ") || "—";
}

export function eventText(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as { text?: unknown; name?: unknown; result?: unknown };
  if (typeof record.text === "string") return record.text;
  if (typeof record.name === "string") {
    return record.result ? `${record.name}` : `Called ${record.name}`;
  }
  return "";
}
