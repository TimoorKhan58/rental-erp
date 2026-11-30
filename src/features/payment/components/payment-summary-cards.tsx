"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import type { PaymentSummaryStats } from "../mappers/payment-summary.mapper";

type PaymentSummaryCardsProps = {
  stats: PaymentSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof PaymentSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activePayments",
    label: "All payments",
    hint: "Not counting voided",
  },
  {
    id: "totalCollected",
    label: "Total collected",
    hint: "Posted payments, in total",
    format: (value) => formatCurrency(value),
  },
  {
    id: "pendingCount",
    label: "Not posted yet",
    hint: "Recorded, not counted yet",
    tone: "warning",
  },
  {
    id: "postedCount",
    label: "Posted",
    hint: "Counted in your books",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function PaymentSummaryCards({
  stats,
  isLoading,
  className,
}: PaymentSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Payment summary"
      isLoading={isLoading}
      loadingCount={cardConfigs.length}
      className={className}
      items={cardConfigs.map((config) => {
        const value = stats?.[config.id] ?? 0;
        return {
          id: config.id,
          label: config.label,
          hint: config.hint,
          value: config.format ? config.format(value) : value.toLocaleString(),
          tone: value > 0 ? config.tone : undefined,
        };
      })}
    />
  );
}
