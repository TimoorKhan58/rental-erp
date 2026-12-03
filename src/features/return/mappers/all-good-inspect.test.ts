import { describe, expect, it } from "vitest";

import { toAllGoodInspectPayload } from "./return-form.mapper";

const item = (over: Record<string, unknown>) => ({
  rentalOrderItemId: "line-1",
  returnedQuantity: 100,
  ownedQuantity: null,
  externalQuantity: null,
  goodQuantity: 0,
  damagedQuantity: 0,
  lostQuantity: 0,
  missingQuantity: 0,
  ownedGoodQuantity: 0,
  ownedDamagedQuantity: 0,
  ownedLostQuantity: 0,
  externalGoodQuantity: 0,
  externalDamagedQuantity: 0,
  externalLostQuantity: 0,
  notes: null,
  ...over,
});

describe("toAllGoodInspectPayload", () => {
  it("checks every returned item as good", () => {
    const payload = toAllGoodInspectPayload({ items: [item({})] } as never);
    expect(payload.items[0]).toMatchObject({ goodQuantity: 100, damagedQuantity: 0, lostQuantity: 0, missingQuantity: 0 });
  });

  it("keeps own and hired items apart when both came back", () => {
    const payload = toAllGoodInspectPayload({
      items: [item({ ownedQuantity: 60, externalQuantity: 40 })],
    } as never);
    expect(payload.items[0]).toMatchObject({
      goodQuantity: 100,
      ownedGoodQuantity: 60,
      externalGoodQuantity: 40,
      ownedDamagedQuantity: 0,
      externalLostQuantity: 0,
    });
  });
});
