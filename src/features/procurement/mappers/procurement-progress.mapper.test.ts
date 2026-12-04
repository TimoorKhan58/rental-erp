import { describe, expect, it } from "vitest";

import {
  currentPurchaseStep,
  deliveryDaysLate,
  getPurchaseNextStep,
  purchaseStepCaption,
} from "./procurement-progress.mapper";

const po = (over: Record<string, unknown> = {}) =>
  ({
    status: "APPROVED",
    items: [{ quantity: 100, receivedQuantity: 0 }],
    balance: 5000,
    paidAmount: 0,
    orderTotal: 5000,
    expectedDate: null,
    ...over,
  }) as never;

describe("purchase progress", () => {
  it.each([
    ["DRAFT", 5000, 1],
    ["APPROVED", 5000, 2],
    ["PARTIALLY_RECEIVED", 5000, 2],
    ["RECEIVED", 5000, 3],
    ["RECEIVED", 0, 4],
  ] as const)("%s owing %i is at step %i", (status, balance, step) => {
    expect(currentPurchaseStep({ status, balance })).toBe(step);
  });

  it("says how much has arrived on a part delivery", () => {
    expect(purchaseStepCaption(po({ status: "PARTIALLY_RECEIVED", items: [{ quantity: 100, receivedQuantity: 40 }] }))).toBe(
      "40 of 100 arrived",
    );
  });

  it("counts a delivery late only while goods are still to come", () => {
    expect(deliveryDaysLate(po({ expectedDate: "2026-12-01" }), "2026-12-03")).toBe(2);
    expect(deliveryDaysLate(po({ expectedDate: "2026-12-05" }), "2026-12-03")).toBe(0);
    expect(deliveryDaysLate(po({ status: "RECEIVED", expectedDate: "2026-12-01" }), "2026-12-03")).toBe(0);
  });
});

describe("getPurchaseNextStep", () => {
  it("asks to approve a draft", () => {
    expect(getPurchaseNextStep(po({ status: "DRAFT" })).action).toEqual({ kind: "approve", label: "Approve order" });
  });

  it("asks to receive goods, urgently when late", () => {
    expect(getPurchaseNextStep(po(), "2026-12-03").action?.kind).toBe("receive");
    const late = getPurchaseNextStep(po({ expectedDate: "2026-12-01" }), "2026-12-03");
    expect(late.tone).toBe("urgent");
    expect(late.title).toBe("Delivery is late by 2 days");
  });

  it("asks to pay once everything arrived, then says all done", () => {
    const pay = getPurchaseNextStep(po({ status: "RECEIVED", items: [{ quantity: 100, receivedQuantity: 100 }] }));
    expect(pay.action?.kind).toBe("pay");
    expect(getPurchaseNextStep(po({ status: "RECEIVED", balance: 0 })).tone).toBe("done");
  });
});
