"use client";

import { ListSummary } from "@/components/shared";

type CustomerSummaryCardsProps = {
  total: number;
  active: number;
  inactive: number;
  isLoading?: boolean;
};

/** The numbers above the customer list, in one slim strip (UI revamp step 3). */
export function CustomerSummaryCards({
  total,
  active,
  inactive,
  isLoading,
}: CustomerSummaryCardsProps) {
  return (
    <ListSummary
      label="Customer summary"
      isLoading={isLoading}
      loadingCount={3}
      items={[
        { id: "total", label: "Total", value: total.toLocaleString() },
        { id: "active", label: "Active", value: active.toLocaleString() },
        { id: "inactive", label: "Inactive", value: inactive.toLocaleString() },
      ]}
    />
  );
}
