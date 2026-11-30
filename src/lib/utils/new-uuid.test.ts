import { describe, expect, it } from "vitest";
import { z } from "zod";

import { newUuid } from "./new-uuid";

describe("newUuid", () => {
  it("makes valid, different v4 ids", () => {
    const ids = Array.from({ length: 500 }, newUuid);
    expect(new Set(ids).size).toBe(500);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(z.string().uuid().safeParse(id).success).toBe(true);
    }
  });
});
