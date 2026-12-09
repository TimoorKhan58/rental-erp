import { describe, expect, it } from "vitest";

import { ListRentalOrdersSchema } from "./list-rental-orders.schema";
import { mapRentalOrderFilter } from "@/modules/rental-order/infrastructure/repositories/rental-order-query.filters";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("orders list — ids filter (huge-data test 2026-12-09)", () => {
  it("splits, trims and de-duplicates the ids", () => {
    const parsed = ListRentalOrdersSchema.parse({ ids: ` ${A},${B},${A} ` });
    expect(parsed.ids).toEqual([A, B]);
  });

  it("survives being checked twice (route, then service)", () => {
    const once = ListRentalOrdersSchema.parse({ ids: `${A},${B}` });
    expect(ListRentalOrdersSchema.parse(once).ids).toEqual([A, B]);
  });

  it("is absent when not asked for", () => {
    expect(ListRentalOrdersSchema.parse({}).ids).toBeUndefined();
  });

  it("refuses something that is not an id", () => {
    expect(() => ListRentalOrdersSchema.parse({ ids: "not-an-id" })).toThrow();
  });

  it("refuses more than 100 ids", () => {
    const many = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(() => ListRentalOrdersSchema.parse({ ids: many.join(",") })).toThrow();
  });

  it("filters the database query to those orders", () => {
    expect(mapRentalOrderFilter({ ids: [A, B] })).toEqual({ id: { in: [A, B] } });
  });
});
