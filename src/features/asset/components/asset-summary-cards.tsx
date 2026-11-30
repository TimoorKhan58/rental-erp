"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import type { AssetSummaryStats } from "../mappers/asset-summary.mapper";

type AssetSummaryCardsProps = {
  stats: AssetSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof AssetSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "totalAssets",
    label: "Total assets",
    hint: "All registered assets",
  },
  {
    id: "totalBookValue",
    label: "Book value",
    hint: "Current book value total",
    format: (value) => formatCurrency(value),
  },
  {
    id: "activeCount",
    label: "Active",
    hint: "In service",
  },
  {
    id: "underMaintenanceCount",
    label: "Under maintenance",
    hint: "Temporarily offline",
    tone: "warning",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function AssetSummaryCards({
  stats,
  isLoading,
  className,
}: AssetSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Asset summary"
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
