"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import type { RentalOrderSummaryStats } from "../mappers/rental-order-summary.mapper";

type RentalOrderSummaryCardsProps = {
  stats: RentalOrderSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof RentalOrderSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeOrders",
    label: "All orders",
    hint: "Not counting cancelled",
  },
  {
    id: "totalRevenue",
    label: "Value of these orders",
    hint: "Order totals added up",
    format: (value) => formatCurrency(value),
  },
  {
    id: "pendingActionCount",
    label: "Needs action",
    hint: "Drafts, and booked orders with items not held yet",
    tone: "warning",
  },
  {
    id: "reservedCount",
    label: "Items held",
    hint: "Every item put aside for the order",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function RentalOrderSummaryCards({
  stats,
  isLoading,
  className,
}: RentalOrderSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Rental order summary"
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
