"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import type { InventorySummaryStats } from "../types";

type InventorySummaryCardsProps = {
  stats: InventorySummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof InventorySummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "totalOnHand",
    label: "In stock",
    hint: "Across all warehouses",
  },
  {
    id: "totalAvailable",
    label: "Free to rent",
    hint: "Can go on a new order",
  },
  {
    id: "lowStockCount",
    label: "Running low",
    hint: "At or below your reorder level",
    tone: "warning",
  },
  {
    id: "outOfStockCount",
    label: "None free",
    hint: "Nothing free to rent",
    tone: "danger",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function InventorySummaryCards({
  stats,
  isLoading,
  className,
}: InventorySummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Inventory summary"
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
