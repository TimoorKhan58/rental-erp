import { describe, expect, it } from "vitest";

import { calculateRentalDays } from "../mappers";
import { addDaysIso } from "./rental-order-form";

describe("New order length buttons (UI revamp step 6)", () => {
  it("moves the end date by whole calendar days", () => {
    expect(addDaysIso("2026-11-29T00:00:00.000Z", 1)).toBe("2026-11-30T00:00:00.000Z");
    expect(addDaysIso("2026-11-29T00:00:00.000Z", 7)).toBe("2026-12-06T00:00:00.000Z");
  });

  it("crosses month and year ends", () => {
    expect(addDaysIso("2026-12-30T00:00:00.000Z", 3)).toBe("2027-01-02T00:00:00.000Z");
    expect(addDaysIso("2027-02-27T00:00:00.000Z", 2)).toBe("2027-03-01T00:00:00.000Z");
  });

  it("each button gives exactly that many rental days", () => {
    const start = "2026-11-29T00:00:00.000Z";
    for (const days of [1, 2, 3, 7]) {
      expect(calculateRentalDays(start, addDaysIso(start, days))).toBe(days);
    }
  });
});
