import { describe, expect, it } from "vitest";

import { paymentToRecord } from "./use-bill-now";

describe("paymentToRecord", () => {
  it("takes the whole balance for paid in full", () => {
    expect(paymentToRecord({ pay: "FULL", amount: 0 }, 5000)).toBe(5000);
  });
  it("takes the part typed in, never more than is owed", () => {
    expect(paymentToRecord({ pay: "PART", amount: 2000 }, 5000)).toBe(2000);
    expect(paymentToRecord({ pay: "PART", amount: 9000 }, 5000)).toBe(5000);
  });
  it("records nothing when there is no payment or nothing owed", () => {
    expect(paymentToRecord({ pay: "NONE", amount: 100 }, 5000)).toBe(0);
    expect(paymentToRecord({ pay: "FULL", amount: 0 }, 0)).toBe(0);
  });
});
