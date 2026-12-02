import { formatCurrency } from "@/lib/utils";
import type { HireInDefault, HireInPricing, HireInPriceRule } from "@/shared/domain/hire-in-pricing";

export { priceHiredItem, hireDays, type HireInPriceRule } from "@/shared/domain/hire-in-pricing";

export const PRICE_RULE_OPTIONS: Array<{ value: HireInPriceRule; label: string; hint: string }> = [
  {
    value: "SHARE",
    label: "Share of customer price",
    hint: "The supplier gets a % of what the customer pays for these items.",
  },
  {
    value: "PER_DAY",
    label: "Price per item per day",
    hint: "The supplier charges each item for every day of the hire.",
  },
  {
    value: "FIXED",
    label: "Fixed price per item",
    hint: "One price per item for the whole hire.",
  },
];

/** What the price box on a hire-in line means under each rule. */
export const RATE_LABEL: Record<HireInPriceRule, string> = {
  FIXED: "Price per item",
  PER_DAY: "Price per item per day",
  SHARE: "Customer price",
};

/** One line in plain words, e.g. "50% of the customer price". */
export function describePriceRule(
  value: Pick<HireInPricing, "rule" | "sharePercent"> | HireInDefault | null | undefined,
  rate?: number | null,
): string {
  if (!value) {
    return "Fixed price per item";
  }
  if (value.rule === "SHARE") {
    return `${value.sharePercent ?? 0}% of the customer price`;
  }
  const price = rate ?? ("rate" in value ? value.rate : null);
  const amount = price != null && price > 0 ? `${formatCurrency(price)} ` : "";
  return value.rule === "PER_DAY" ? `${amount}per item per day`.trim() : `${amount}per item`.trim();
}
