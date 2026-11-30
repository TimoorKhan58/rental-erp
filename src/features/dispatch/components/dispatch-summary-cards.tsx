"use client";

import { ListSummary, type ListSummaryTone } from "@/components/shared";
import type { DispatchSummaryStats } from "../mappers/dispatch-summary.mapper";

type DispatchSummaryCardsProps = {
  stats: DispatchSummaryStats | undefined;
  isLoading?: boolean;
  className?: string;
};

type SummaryCardConfig = {
  id: keyof DispatchSummaryStats;
  label: string;
  hint: string;
  /** Shown as a coloured dot when the number is above zero. */
  tone?: ListSummaryTone;
  format?: (value: number) => string;
};

const cardConfigs: SummaryCardConfig[] = [
  {
    id: "activeDispatches",
    label: "All deliveries",
    hint: "Not counting cancelled",
  },
  {
    id: "pendingActionCount",
    label: "Needs action",
    hint: "Waiting to be sent",
    tone: "warning",
  },
  {
    id: "inTransitCount",
    label: "In transit",
    hint: "Sent, not yet delivered",
  },
  {
    id: "completedCount",
    label: "Completed",
    hint: "Delivered",
  },
];

/** The numbers above the list, in one slim strip (UI revamp step 3). */
export function DispatchSummaryCards({
  stats,
  isLoading,
  className,
}: DispatchSummaryCardsProps) {
  if (!isLoading && !stats) {
    return null;
  }

  return (
    <ListSummary
      label="Delivery summary"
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
