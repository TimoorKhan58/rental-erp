import { describe, expect, it } from "vitest";

import type { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import type { Return } from "@/modules/return/domain";

import { buildRentalInvoiceLinesFromOrder } from "./build-rental-invoice-lines";

const order = {
  items: [
    { id: "item-1", productId: "prod-1", quantity: 10, dailyRate: 100, numberOfDays: 2 },
  ],
} as unknown as RentalOrder;

const returns = [
  {
    status: "COMPLETED",
    items: [
      {
        rentalOrderItemId: "item-1",
        damagedQuantity: 2,
        lostQuantity: 1,
        missingQuantity: 0,
        notes: null,
      },
    ],
  },
] as unknown as Return[];

function chargeLines(extra: {
  damageChargeByProductId?: Map<string, number>;
  conditionChargeOverrides?: Array<{ rentalOrderItemId: string; damageUnitPrice?: number }>;
}) {
  const lines = buildRentalInvoiceLinesFromOrder({
    rentalOrder: order,
    returns,
    productNameById: new Map([["prod-1", "Chair"]]),
    actualPriceByProductId: new Map([["prod-1", 500]]),
    ...extra,
  });
  return {
    damage: lines.find((line) => line.lineType === "DAMAGE_CHARGE"),
    loss: lines.find((line) => line.lineType === "LOST_ITEM_CHARGE"),
  };
}

describe("invoice damage and loss prices", () => {
  it("charges both at the replacement cost when no broken-item price is set", () => {
    const { damage, loss } = chargeLines({});
    expect(damage?.unitPrice).toBe(500);
    expect(loss?.unitPrice).toBe(500);
  });

  it("charges a broken item at its own price and a lost item at the replacement cost", () => {
    const { damage, loss } = chargeLines({ damageChargeByProductId: new Map([["prod-1", 120]]) });
    expect(damage?.unitPrice).toBe(120);
    expect(damage?.lineTotal).toBe(240);
    expect(loss?.unitPrice).toBe(500);
  });

  it("lets the price typed at billing win over the item's broken-item price", () => {
    const { damage } = chargeLines({
      damageChargeByProductId: new Map([["prod-1", 120]]),
      conditionChargeOverrides: [{ rentalOrderItemId: "item-1", damageUnitPrice: 80 }],
    });
    expect(damage?.unitPrice).toBe(80);
  });
});
