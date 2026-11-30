"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import type { MaintenanceSummaryStats } from "../mappers/maintenance-summary.mapper";

type MaintenanceSummaryCardsProps = {
  stats: MaintenanceSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof MaintenanceSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeRecords",
    label: "Active jobs",
    hint: "Excluding cancelled",
  },
  {
    id: "pendingActionCount",
    label: "Needs action",
    hint: "Scheduled or in progress",
    tone: "warning",
  },
  {
    id: "inProgressCount",
    label: "In progress",
    hint: "Currently being serviced",
  },
  {
    id: "completedCount",
    label: "Completed",
    hint: "Finished maintenance jobs",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function MaintenanceSummaryCards({
  stats,
  isLoading,
  className,
}: MaintenanceSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Maintenance summary"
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
