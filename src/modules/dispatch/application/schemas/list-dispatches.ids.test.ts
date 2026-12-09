import { describe, expect, it } from "vitest";

import { mapDispatchFilter } from "@/modules/dispatch/infrastructure/repositories/dispatch-query.filters";

import { ListDispatchesSchema } from "./list-dispatches.schema";

const A = "11111111-1111-4111-8111-111111111111";

describe("dispatches list — ids filter (huge-data test 2026-12-09)", () => {
  it("parses ids and survives a second check", () => {
    const once = ListDispatchesSchema.parse({ ids: `${A},${A}` });
    expect(once.ids).toEqual([A]);
    expect(ListDispatchesSchema.parse(once).ids).toEqual([A]);
  });

  it("filters the database query to those dispatches", () => {
    expect(mapDispatchFilter({ ids: [A] })).toMatchObject({ id: { in: [A] } });
  });
});
