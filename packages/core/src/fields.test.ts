import { describe, expect, it } from "vitest";
import { validateFieldValues, type BookingFieldDef } from "./fields";

const defs: BookingFieldDef[] = [
  {
    key: "vehicle_registration",
    label: "Vehicle registration",
    type: "TEXT",
    required: true,
    options: null,
    serviceId: null,
  },
  {
    key: "bay",
    label: "Bay",
    type: "SELECT",
    required: false,
    options: ["A", "B"],
    serviceId: null,
  },
];

describe("validateFieldValues", () => {
  it("returns INVALID_FIELDS for a missing required key and writes nothing", () => {
    const result = validateFieldValues(defs, { bay: "A" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("INVALID_FIELDS");
    expect(result.fields.vehicle_registration).toBe("required");
  });

  it("strips unknown keys and accepts valid values", () => {
    const result = validateFieldValues(defs, {
      vehicle_registration: " TX4K9L2 ",
      extra: "nope",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.values).toEqual({ vehicle_registration: "TX4K9L2" });
  });

  it("rejects select values outside the option list", () => {
    const result = validateFieldValues(defs, {
      vehicle_registration: "TX4K9L2",
      bay: "Z",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fields.bay).toBe("invalid");
  });
});
