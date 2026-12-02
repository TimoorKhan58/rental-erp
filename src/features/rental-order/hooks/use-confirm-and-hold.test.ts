import { describe, expect, it } from "vitest";

import { planHold } from "./use-confirm-and-hold";

const line = (productId: string, quantity: number, reservedQuantity = 0) =>
  ({ productId, quantity, reservedQuantity }) as never;

describe("planHold", () => {
  it("keeps aside everything when stock allows", () => {
    const plan = planHold({ items: [line("chair", 100), line("table", 10)] }, new Map([["chair", 500], ["table", 20]]));
    expect(plan).toEqual({
      items: [{ productId: "chair", quantity: 100 }, { productId: "table", quantity: 10 }],
      needed: 110,
      held: 110,
    });
  });

  it("holds what there is and reports the rest as short", () => {
    const plan = planHold({ items: [line("chair", 1300)] }, new Map([["chair", 800]]));
    expect(plan.items).toEqual([{ productId: "chair", quantity: 800 }]);
    expect(plan.needed - plan.held).toBe(500);
  });

  it("skips what is already held and products with no stock", () => {
    const plan = planHold({ items: [line("chair", 10, 10), line("tent", 2)] }, new Map([["tent", 0]]));
    expect(plan).toEqual({ items: [], needed: 2, held: 0 });
  });
});
