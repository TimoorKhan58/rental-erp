"use client";

import { useQuery } from "@tanstack/react-query";
import { ListSummary } from "@/components/shared";
import { fetchAllPages } from "@/lib/api/fetch-all-pages";
import { queryKeys } from "@/lib/query";
import { formatCurrency } from "@/lib/utils";
import { getProcurements } from "../services";

/**
 * The three things people ask first about buying: how many orders are still
 * open, how many are on their way, and how much is owed to suppliers.
 * Summed from the list (purchase orders are few), so it needs no new API.
 */
export function ProcurementSummaryCards({ className }: { className?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.procurement.list({ all: true, summary: true }),
    queryFn: () => fetchAllPages(getProcurements, {}),
    staleTime: 60_000,
  });

  const orders = (data?.items ?? []).filter((order) => order.status !== "CANCELLED");
  const open = orders.filter((order) => order.status === "DRAFT" || order.status === "APPROVED");
  const partly = orders.filter((order) => order.status === "PARTIALLY_RECEIVED");
  const owed = orders.reduce((sum, order) => sum + Math.max(order.balance, 0), 0);
  const owedTo = new Set(orders.filter((order) => order.balance > 0).map((order) => order.supplierId)).size;

  return (
    <ListSummary
      label="Purchases summary"
      isLoading={isLoading}
      loadingCount={3}
      className={className}
      items={[
        {
          id: "waiting",
          label: "Waiting to arrive",
          value: String(open.length + partly.length),
          hint: partly.length > 0 ? `${partly.length} partly received` : "Not received yet",
        },
        {
          id: "owed",
          label: "Owed to suppliers",
          value: formatCurrency(owed),
          hint: owed > 0 ? `To ${owedTo} supplier${owedTo === 1 ? "" : "s"}` : "Nothing owed",
          tone: owed > 0 ? "warning" : undefined,
        },
        {
          id: "all",
          label: "All purchases",
          value: String(orders.length),
          hint: "Not counting cancelled",
        },
      ]}
    />
  );
}
