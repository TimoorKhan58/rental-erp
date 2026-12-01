import { describe, expect, it } from "vitest";

import { phoneKey } from "./phone-key";

describe("phoneKey", () => {
  it.each(["03991234567", "0399-1234567", "0399 123 4567", "+92 399 1234567", "923991234567", "0092-399-1234567"])(
    "sees %s as the same number",
    (phone) => {
      expect(phoneKey(phone)).toBe("3991234567");
    },
  );

  it("keeps different numbers apart", () => {
    expect(phoneKey("03991234568")).not.toBe(phoneKey("03991234567"));
    // Not Pakistan's code plus ten digits, so nothing is taken off.
    expect(phoneKey("+1 925 5550123")).toBe("19255550123");
    expect(phoneKey("9212345")).toBe("9212345");
  });
});
