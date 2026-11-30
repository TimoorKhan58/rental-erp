import { describe, expect, it } from "vitest";

import { RENTAL_ORDER_STAGE_STATUSES } from "@/modules/rental-order/domain/rental-order-stage";

import { buildReservationWhere, mapRentalOrderFilter } from "./rental-order-query.filters";

describe("order list stage filter (usability revamp R3)", () => {
  it("turns a stage into a status list", () => {
    expect(mapRentalOrderFilter({ statusIn: RENTAL_ORDER_STAGE_STATUSES.upcoming })).toMatchObject({
      status: { in: ["CONFIRMED", "RESERVED"] },
    });
  });

  it("late means out with the customer and due back before today", () => {
    const today = new Date("2026-11-18T00:00:00.000Z");
    expect(
      mapRentalOrderFilter({ statusIn: RENTAL_ORDER_STAGE_STATUSES.late, returnBefore: today }),
    ).toMatchObject({
      status: { in: ["DISPATCHED", "ON_RENT", "PARTIALLY_RETURNED"] },
      expectedReturnDate: { lt: today },
    });
  });

  it("active means every status except cancelled", () => {
    expect(RENTAL_ORDER_STAGE_STATUSES.active).not.toContain("CANCELLED");
    expect(RENTAL_ORDER_STAGE_STATUSES.active).toHaveLength(8);
  });

  it("start dates filter the start day, both ends included", () => {
    const startFrom = new Date("2026-11-30T00:00:00.000Z");
    const startTo = new Date("2026-12-06T00:00:00.000Z");
    expect(mapRentalOrderFilter({ startFrom, startTo })).toEqual({ eventStartDate: { gte: startFrom, lte: startTo } });
    expect(mapRentalOrderFilter({ startFrom })).toEqual({ eventStartDate: { gte: startFrom } });
    expect(mapRentalOrderFilter({ startTo })).toEqual({ eventStartDate: { lte: startTo } });
  });

  it("a start limit and the calendar window combine, and the earlier end decides", () => {
    const eventFrom = new Date("2026-11-01T00:00:00.000Z");
    const eventTo = new Date("2026-11-30T00:00:00.000Z");
    const startTo = new Date("2026-11-15T00:00:00.000Z");
    expect(mapRentalOrderFilter({ eventFrom, eventTo })).toEqual({
      eventEndDate: { gte: eventFrom },
      eventStartDate: { lte: eventTo },
    });
    expect(mapRentalOrderFilter({ eventTo, startTo })).toEqual({ eventStartDate: { lte: startTo } });
  });

  it("an exact status wins over the stage", () => {
    expect(mapRentalOrderFilter({ status: "DRAFT", statusIn: ["CANCELLED"] })).toMatchObject({ status: "DRAFT" });
  });
});

describe("order list reservation filter", () => {
  const quantity = { name: "quantity" } as never;

  it("turns each status into line conditions, like deriveReservationStatus", () => {
    const anyHeld = { reservedQuantity: { gt: 0 } };
    const notFullyHeld = { reservedQuantity: { lt: quantity } };
    expect(buildReservationWhere("not-started", quantity)).toEqual({ items: { none: anyHeld } });
    expect(buildReservationWhere("complete", quantity)).toEqual({
      AND: [{ items: { some: anyHeld } }, { items: { none: notFullyHeld } }],
    });
    expect(buildReservationWhere("partial", quantity)).toEqual({
      AND: [{ items: { some: anyHeld } }, { items: { some: notFullyHeld } }],
    });
  });
});
