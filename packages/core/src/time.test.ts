import { describe, expect, it } from "vitest";
import {
  calendarDateInZone,
  isIsoDate,
  isUsTimeZone,
  zonedDateTime,
} from "./time";

describe("zonedDateTime", () => {
  it("maps 09:00 America/Chicago in January to 15:00 UTC (CST)", () => {
    const instant = zonedDateTime("America/Chicago", "2026-01-12", "09:00");
    expect(instant?.toISOString()).toBe("2026-01-12T15:00:00.000Z");
  });

  it("maps 09:00 America/Chicago in July to 14:00 UTC (CDT)", () => {
    const instant = zonedDateTime("America/Chicago", "2026-07-13", "09:00");
    expect(instant?.toISOString()).toBe("2026-07-13T14:00:00.000Z");
  });

  it("maps the same wall clock in New York to a different UTC instant", () => {
    const chicago = zonedDateTime("America/Chicago", "2026-01-12", "09:00");
    const york = zonedDateTime("America/New_York", "2026-01-12", "09:00");
    expect(york?.toISOString()).toBe("2026-01-12T14:00:00.000Z");
    expect(chicago?.getTime()).not.toBe(york?.getTime());
  });

  it("returns null for the spring-forward gap in Chicago", () => {
    // 2026-03-08 02:00 does not exist in America/Chicago.
    expect(zonedDateTime("America/Chicago", "2026-03-08", "02:00")).toBeNull();
    expect(zonedDateTime("America/Chicago", "2026-03-08", "02:30")).toBeNull();
    expect(zonedDateTime("America/Chicago", "2026-03-08", "01:30")?.toISOString()).toBe(
      "2026-03-08T07:30:00.000Z",
    );
    expect(zonedDateTime("America/Chicago", "2026-03-08", "03:00")?.toISOString()).toBe(
      "2026-03-08T08:00:00.000Z",
    );
  });

  it("picks a single instant for the fall-back overlap", () => {
    const oneThirty = zonedDateTime("America/Chicago", "2026-11-01", "01:30");
    expect(oneThirty).not.toBeNull();
    expect(calendarDateInZone(oneThirty!, "America/Chicago")).toBe("2026-11-01");
  });
});

describe("date helpers", () => {
  it("accepts real ISO dates and rejects impossible ones", () => {
    expect(isIsoDate("2026-01-12")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("12-01-2026")).toBe(false);
  });

  it("accepts US IANA zones only", () => {
    expect(isUsTimeZone("America/Chicago")).toBe(true);
    expect(isUsTimeZone("America/New_York")).toBe(true);
    expect(isUsTimeZone("Europe/London")).toBe(false);
  });
});
