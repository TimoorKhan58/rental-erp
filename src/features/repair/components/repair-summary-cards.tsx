"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import type { RepairSummaryStats } from "../mappers/repair-summary.mapper";

type RepairSummaryCardsProps = {
  stats: RepairSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof RepairSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeRepairs",
    label: "All repair jobs",
    hint: "Open and finished, not cancelled",
  },
  {
    id: "pendingActionCount",
    label: "Still open",
    hint: "Waiting or being repaired",
    tone: "warning",
  },
  {
    id: "inProgressCount",
    label: "In progress",
    hint: "Currently being repaired",
  },
  {
    id: "completedCount",
    label: "Completed",
    hint: "Finished repair jobs",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function RepairSummaryCards({
  stats,
  isLoading,
  className,
}: RepairSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Repair summary"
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
