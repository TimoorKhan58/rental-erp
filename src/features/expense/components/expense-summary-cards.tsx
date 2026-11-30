"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import type { ExpenseSummaryStats } from "../mappers/expense-summary.mapper";

type ExpenseSummaryCardsProps = {
  stats: ExpenseSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof ExpenseSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "totalExpenses",
    label: "Total expenses",
    hint: "All recorded expenses",
  },
  {
    id: "totalPaidAmount",
    label: "Total paid",
    hint: "Paid expense amount",
    format: (value) => formatCurrency(value),
  },
  {
    id: "submittedCount",
    label: "Awaiting approval",
    hint: "Submitted expenses",
    tone: "warning",
  },
  {
    id: "approvedCount",
    label: "Ready to pay",
    hint: "Approved, not yet paid",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function ExpenseSummaryCards({
  stats,
  isLoading,
  className,
}: ExpenseSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Expense summary"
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
