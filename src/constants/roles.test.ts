import { describe, expect, it } from "vitest";

import { describeRole, USER_ROLE_LIST, USER_ROLE_SUMMARIES } from "./roles";

describe("describeRole", () => {
  it("has a plain-words summary for every role", () => {
    for (const role of USER_ROLE_LIST) {
      expect(USER_ROLE_SUMMARIES[role].length).toBeGreaterThan(10);
      expect(describeRole(role)).toBe(USER_ROLE_SUMMARIES[role]);
    }
  });

  it("falls back for an unknown or empty role", () => {
    expect(describeRole(undefined)).toMatch(/allowed to do/);
    expect(describeRole("custom")).toMatch(/allowed to do/);
  });
});
