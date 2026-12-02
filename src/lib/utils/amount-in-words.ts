const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** 0–999 in words ("" for 0). */
function underThousand(value: number): string {
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const parts: string[] = [];
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} Hundred`);
  }
  if (rest > 0) {
    parts.push(rest < 20 ? ONES[rest]! : [TENS[Math.floor(rest / 10)], ONES[rest % 10]].filter(Boolean).join("-"));
  }
  return parts.join(" ");
}

/** Lakh and crore for South Asian currencies, thousand and million elsewhere. */
const SOUTH_ASIAN = new Set(["PKR", "INR", "NPR", "BDT", "LKR"]);

function integerInWords(value: number, southAsian: boolean): string {
  if (value === 0) {
    return "Zero";
  }
  const groups: Array<[number, string]> = southAsian
    ? [
        [10_000_000, "Crore"],
        [100_000, "Lakh"],
        [1_000, "Thousand"],
      ]
    : [
        [1_000_000_000, "Billion"],
        [1_000_000, "Million"],
        [1_000, "Thousand"],
      ];
  const parts: string[] = [];
  let left = value;
  for (const [size, name] of groups) {
    if (left >= size) {
      const count = Math.floor(left / size);
      // A crore count can itself pass 999 (e.g. 1,500 crore).
      parts.push(`${count >= 1000 ? integerInWords(count, southAsian) : underThousand(count)} ${name}`);
      left %= size;
    }
  }
  if (left > 0) {
    parts.push(underThousand(left));
  }
  return parts.join(" ");
}

const UNITS: Record<string, [major: string, minor: string]> = {
  PKR: ["Rupees", "Paisa"],
  INR: ["Rupees", "Paise"],
  NPR: ["Rupees", "Paisa"],
  LKR: ["Rupees", "Cents"],
  BDT: ["Taka", "Poisha"],
  USD: ["Dollars", "Cents"],
  EUR: ["Euros", "Cents"],
  GBP: ["Pounds", "Pence"],
  AED: ["Dirhams", "Fils"],
  SAR: ["Riyals", "Halalas"],
};

/**
 * An amount written out for a printed invoice, e.g. 1,250.50 PKR →
 * "Rupees One Thousand Two Hundred Fifty and Paisa Fifty Only".
 */
export function amountInWords(amount: number, currency: string): string {
  const code = currency.toUpperCase();
  const [major, minor] = UNITS[code] ?? [code, "Cents"];
  const southAsian = SOUTH_ASIAN.has(code);
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const words = `${major} ${integerInWords(whole, southAsian)}`;
  return fraction > 0
    ? `${words} and ${minor} ${integerInWords(fraction, southAsian)} Only`
    : `${words} Only`;
}
