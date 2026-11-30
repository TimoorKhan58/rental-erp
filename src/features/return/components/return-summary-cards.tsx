"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import type { ReturnSummaryStats } from "../mappers/return-summary.mapper";

type ReturnSummaryCardsProps = {
  stats: ReturnSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof ReturnSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeReturns",
    label: "All returns",
    hint: "Not counting cancelled",
  },
  {
    id: "pendingActionCount",
    label: "Still open",
    hint: "Not finished yet",
    tone: "warning",
  },
  {
    id: "awaitingInspectionCount",
    label: "To check",
    hint: "Came back, not checked yet",
  },
  {
    id: "completedCount",
    label: "Completed",
    hint: "Finished, stock updated",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function ReturnSummaryCards({
  stats,
  isLoading,
  className,
}: ReturnSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Return summary"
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
