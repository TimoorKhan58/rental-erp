"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import type { RentalInvoiceSummaryStats } from "../mappers/rental-invoice-summary.mapper";

type RentalInvoiceSummaryCardsProps = {
  stats: RentalInvoiceSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof RentalInvoiceSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeInvoices",
    label: "All invoices",
    hint: "Not counting voided",
  },
  {
    id: "totalOutstanding",
    label: "Outstanding",
    hint: "Still to collect",
    format: (value) => formatCurrency(value),
    tone: "warning",
  },
  {
    id: "outstandingCount",
    label: "Unpaid invoices",
    hint: "Waiting for payment",
  },
  {
    id: "paidCount",
    label: "Fully paid",
    hint: "Collected in full",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function RentalInvoiceSummaryCards({
  stats,
  isLoading,
  className,
}: RentalInvoiceSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Rental invoice summary"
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
