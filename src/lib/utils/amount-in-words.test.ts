import { describe, expect, it } from "vitest";

import { amountInWords } from "./amount-in-words";

describe("amountInWords", () => {
  it.each([
    [0, "PKR", "Rupees Zero Only"],
    [400, "PKR", "Rupees Four Hundred Only"],
    [1250.5, "PKR", "Rupees One Thousand Two Hundred Fifty and Paisa Fifty Only"],
    [4826500, "PKR", "Rupees Forty-Eight Lakh Twenty-Six Thousand Five Hundred Only"],
    [125000000, "PKR", "Rupees Twelve Crore Fifty Lakh Only"],
    [4826500, "USD", "Dollars Four Million Eight Hundred Twenty-Six Thousand Five Hundred Only"],
    [19.99, "XYZ", "XYZ Nineteen and Cents Ninety-Nine Only"],
  ])("writes %d %s", (amount, currency, words) => {
    expect(amountInWords(amount, currency)).toBe(words);
  });
});
