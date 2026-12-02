import { describe, expect, it } from "vitest";

import { applyHireInPricing } from "@/modules/external-rental/application/services/apply-hire-in-pricing";
import type { CreateExternalRentalAgreementData } from "@/modules/external-rental/domain";

import {
  HireInDefaultSchema,
  hireDays,
  priceHiredItem,
  readHireInDefault,
  readHireInPricing,
} from "./hire-in-pricing";

const base = { rate: 0, sharePercent: null, hireDays: 3, customerDailyRate: 10, customerDays: 1 };

describe("priceHiredItem", () => {
  it("gives the supplier a share of what the customer pays", () => {
    // 500 chairs at Rs 10 for 1 day = Rs 5,000; half of it = Rs 2,500.
    const priced = priceHiredItem("SHARE", { ...base, sharePercent: 50 });
    expect(priced.unitCost).toBe(5);
    expect(priced.unitCost * 500).toBe(2500);
    expect(priced.line).toEqual({ rate: 10, days: 1 });
  });

  it("charges per item per day of the hire", () => {
    expect(priceHiredItem("PER_DAY", { ...base, rate: 4 }).unitCost).toBe(12);
  });

  it("keeps a fixed price as it is", () => {
    expect(priceHiredItem("FIXED", { ...base, rate: 7.5 }).unitCost).toBe(7.5);
  });

  it("rounds to paisa", () => {
    expect(priceHiredItem("SHARE", { ...base, customerDailyRate: 9.99, sharePercent: 33 }).unitCost).toBe(3.3);
  });
});

describe("hireDays", () => {
  it("counts like rental orders do, at least one day", () => {
    expect(hireDays(new Date("2026-12-02"), new Date("2026-12-02"))).toBe(1);
    expect(hireDays(new Date("2026-12-02"), new Date("2026-12-05"))).toBe(3);
  });
});

describe("stored rules", () => {
  it("reads a supplier's usual rule and refuses a share without a %", () => {
    expect(readHireInDefault({ rule: "SHARE", sharePercent: 50 })).toEqual({ rule: "SHARE", sharePercent: 50 });
    expect(HireInDefaultSchema.safeParse({ rule: "SHARE" }).success).toBe(false);
    expect(readHireInDefault(null)).toBeNull();
  });

  it("treats older hire-ins without pricing as fixed price", () => {
    expect(readHireInPricing(null)).toBeNull();
    expect(readHireInPricing({ rule: "SHARE", sharePercent: 50, lines: [{ rentalOrderItemId: "a", rate: 10, days: 1 }] }))
      .toEqual({ rule: "SHARE", sharePercent: 50, lines: [{ rentalOrderItemId: "a", rate: 10, days: 1 }] });
  });
});

describe("applyHireInPricing", () => {
  const data = {
    hireStartDate: new Date("2026-12-02"),
    hireEndDate: new Date("2026-12-04"),
    items: [{ rentalOrderItemId: "line-1", productId: "p", quantityRequested: 500, unitCost: 4 }],
  } as unknown as CreateExternalRentalAgreementData;
  const order = { items: [{ id: "line-1", dailyRate: 10, numberOfDays: 2 }] } as never;

  it("works out each item's cost and keeps how", () => {
    const priced = applyHireInPricing(data, order, "SHARE", 50);
    expect(priced.items[0]!.unitCost).toBe(10);
    expect(priced.pricing).toEqual({
      rule: "SHARE",
      sharePercent: 50,
      lines: [{ rentalOrderItemId: "line-1", rate: 10, days: 2 }],
    });
    expect(applyHireInPricing(data, order, "PER_DAY", null).items[0]!.unitCost).toBe(8);
    expect(applyHireInPricing(data, order, "FIXED", null).items[0]!.unitCost).toBe(4);
  });

  it("needs a share between 1 and 100 %", () => {
    expect(() => applyHireInPricing(data, order, "SHARE", null)).toThrow(/share/);
    expect(() => applyHireInPricing(data, order, "SHARE", 150)).toThrow(/share/);
  });
});
