import { z } from "zod";

/**
 * How a hire-in's cost is worked out. Each business, and each supplier, can
 * use its own rule:
 *
 *   FIXED    a price per item for the whole hire
 *   PER_DAY  a price per item per day of the hire
 *   SHARE    a share (%) of what the customer is charged for those items
 */
export const HIRE_IN_PRICE_RULES = ["FIXED", "PER_DAY", "SHARE"] as const;
export type HireInPriceRule = (typeof HIRE_IN_PRICE_RULES)[number];

/** A supplier's usual rule, filled in on each new hire-in from them. */
export const HireInDefaultSchema = z
  .object({
    rule: z.enum(HIRE_IN_PRICE_RULES),
    /** For SHARE: the supplier's share of the customer price, in %. */
    sharePercent: z.coerce.number().positive().max(100).optional().nullable(),
    /** For FIXED and PER_DAY: the usual price per item (per day). */
    rate: z.coerce.number().nonnegative().optional().nullable(),
  })
  .refine((value) => value.rule !== "SHARE" || (value.sharePercent ?? 0) > 0, {
    message: "Enter the supplier's share in %",
    path: ["sharePercent"],
  });
export type HireInDefault = z.infer<typeof HireInDefaultSchema>;

/** One line of how a hire-in was priced, kept with the hire-in for its bill. */
export type HireInPriceLine = {
  rentalOrderItemId: string;
  /** Supplier price per item (FIXED), per item per day (PER_DAY), or the customer's daily rate (SHARE). */
  rate: number;
  /** Days the price covers (1 for FIXED). */
  days: number;
};

export type HireInPricing = {
  rule: HireInPriceRule;
  sharePercent: number | null;
  lines: HireInPriceLine[];
};

const money = (value: number) => Math.round(value * 100) / 100;

/** Days between two dates, at least 1 (the same count rental orders use). */
export function hireDays(start: Date, end: Date): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  const elapsed = end.getTime() - start.getTime();
  return elapsed <= msPerDay ? 1 : Math.ceil(elapsed / msPerDay);
}

/**
 * The cost of one hired item under a rule.
 *   FIXED    rate
 *   PER_DAY  rate × hire days
 *   SHARE    customer daily rate × customer days × share %
 */
export function priceHiredItem(
  rule: HireInPriceRule,
  params: {
    /** Supplier price (FIXED: per item; PER_DAY: per item per day). */
    rate: number;
    sharePercent: number | null;
    hireDays: number;
    customerDailyRate: number;
    customerDays: number;
  },
): { unitCost: number; line: Omit<HireInPriceLine, "rentalOrderItemId"> } {
  switch (rule) {
    case "PER_DAY":
      return {
        unitCost: money(params.rate * params.hireDays),
        line: { rate: params.rate, days: params.hireDays },
      };
    case "SHARE":
      return {
        unitCost: money(
          (params.customerDailyRate * params.customerDays * (params.sharePercent ?? 0)) / 100,
        ),
        line: { rate: params.customerDailyRate, days: params.customerDays },
      };
    default:
      return { unitCost: money(params.rate), line: { rate: params.rate, days: 1 } };
  }
}

/** Reads a stored pricing record; null for older hire-ins (fixed price). */
export function readHireInPricing(value: unknown): HireInPricing | null {
  if (value === null || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<HireInPricing>;
  if (!HIRE_IN_PRICE_RULES.includes(record.rule as HireInPriceRule) || !Array.isArray(record.lines)) {
    return null;
  }
  return {
    rule: record.rule as HireInPriceRule,
    sharePercent: typeof record.sharePercent === "number" ? record.sharePercent : null,
    lines: record.lines
      .filter(
        (line): line is HireInPriceLine =>
          typeof line?.rentalOrderItemId === "string" &&
          typeof line.rate === "number" &&
          typeof line.days === "number",
      )
      .map((line) => ({ rentalOrderItemId: line.rentalOrderItemId, rate: line.rate, days: line.days })),
  };
}

export function readHireInDefault(value: unknown): HireInDefault | null {
  const parsed = HireInDefaultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
