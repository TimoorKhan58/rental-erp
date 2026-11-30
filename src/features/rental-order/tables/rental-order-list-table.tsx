"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import type { ActiveFilterChip } from "@/components/shared";
import { ActiveFilters, DataTableShell, DataPagination, DateRangeFilter } from "@/components/shared";
import { SearchInput } from "@/components/design-system/form";
import { AppButton } from "@/components/design-system/button";
import { EmptyState, EmptyStateActionButton } from "@/components/feedback";
import { LoadingState } from "@/components/feedback";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROUTES } from "@/config/routes";
import { queryKeys } from "@/lib/query";
import { formatDate } from "@/lib/utils";
import { RESERVATION_LABELS, STATUS_LABELS } from "../mappers";
import { RentalOrderReservationFilterChips, RentalOrderStageTabs, stageCounts } from "../components";
import {
  useRentalOrderFilterOptions,
  useRentalOrderListParams,
  useRentalOrderPermissions,
  useRentalOrders,
} from "../hooks";
import { getRentalOrderTableColumns } from "./rental-order-list-table-columns";
import { CancelRentalOrderDialog } from "../dialogs/cancel-rental-order-dialog";
import { ConfirmRentalOrderDialog } from "../dialogs/confirm-rental-order-dialog";
import { ReserveRentalOrderDialog } from "../dialogs/reserve-rental-order-dialog";
import type { RentalOrderResponse, RentalOrderStatus } from "../types";

type RentalOrderListTableProps = {
  orderStatusCounts?: Partial<Record<"all" | RentalOrderStatus, number>>;
};

export function RentalOrderListTable({
  orderStatusCounts,
}: RentalOrderListTableProps = {}) {
  const queryClient = useQueryClient();
  const {
    params,
    reservationStatus,
    startDateFrom,
    startDateTo,
    localSearch,
    setLocalSearch,
    setSearch,
    setPage,
    setCustomerFilter,
    setWarehouseFilter,
    setStatusFilter,
    setStage,
    setReservationFilter,
    setDateRange,
    setSorting,
    clearAllFilters,
  } = useRentalOrderListParams();
  const { canCreate, canUpdate, canConfirm, canReserve, canCancel } =
    useRentalOrderPermissions();
  const {
    customerOptions,
    warehouseOptions,
    customerLabelById,
    warehouseLabelById,
    customerNameById,
    warehouseNameById,
  } = useRentalOrderFilterOptions();
  // The "All" tab shows every order except cancelled ones; those have their own tab.
  const queryParams = useMemo(
    () => (params.stage || params.status ? params : { ...params, stage: "active" as const }),
    [params],
  );
  const { data, isLoading, isError, error, refetch, isFetching } = useRentalOrders(queryParams);
  // Late depends on each business's today, so the server counts it.
  const lateQuery = useRentalOrders({ stage: "late", page: 1, pageSize: 1 });
  const tabCounts = useMemo(
    () => stageCounts(orderStatusCounts, lateQuery.data?.meta?.total),
    [orderStatusCounts, lateQuery.data?.meta?.total],
  );

  // The chips show on Upcoming only, so they count upcoming orders. The summary's
  // counts cover every order and disagreed with the list under the chips.
  const onUpcoming = params.stage === "upcoming";
  const countQuery = { stage: "upcoming", page: 1, pageSize: 1 } as const;
  const notHeld = useRentalOrders({ ...countQuery, reservationStatus: "not-started" }, { enabled: onUpcoming });
  const partlyHeld = useRentalOrders({ ...countQuery, reservationStatus: "partial" }, { enabled: onUpcoming });
  const fullyHeld = useRentalOrders({ ...countQuery, reservationStatus: "complete" }, { enabled: onUpcoming });
  const reservationCounts = {
    all: tabCounts.upcoming,
    "not-started": notHeld.data?.meta?.total,
    partial: partlyHeld.data?.meta?.total,
    complete: fullyHeld.data?.meta?.total,
  };

  const [confirmTarget, setConfirmTarget] = useState<RentalOrderResponse | null>(null);
  const [reserveTarget, setReserveTarget] = useState<RentalOrderResponse | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RentalOrderResponse | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (localSearch !== (params.search ?? "")) {
        setSearch(localSearch);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [localSearch, params.search, setSearch]);

  const rows = data?.items ?? [];

  const columns = getRentalOrderTableColumns({
    params,
    onSort: setSorting,
    customerLabelById,
    warehouseLabelById,
    customerNameById,
    warehouseNameById,
    canUpdate,
    canConfirm,
    canReserve,
    canCancel,
    onConfirm: setConfirmTarget,
    onReserve: setReserveTarget,
    onCancel: setCancelTarget,
  });

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.lists() });
    void refetch();
  };

  const hasFilters =
    Boolean(params.search) ||
    Boolean(params.customerId) ||
    Boolean(params.warehouseId) ||
    Boolean(params.status) ||
    Boolean(params.stage) ||
    reservationStatus !== "all" ||
    Boolean(startDateFrom) ||
    Boolean(startDateTo);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const filters: ActiveFilterChip[] = [];

    if (params.search) {
      filters.push({
        id: "search",
        label: `Search: ${params.search}`,
        onClear: () => {
          setLocalSearch("");
          setSearch("");
        },
      });
    }

    if (params.status) {
      filters.push({
        id: "status",
        label: `Status: ${STATUS_LABELS[params.status]}`,
        onClear: () => setStatusFilter(undefined),
      });
    }

    if (reservationStatus !== "all") {
      filters.push({
        id: "reservationStatus",
        label: `Reservation: ${RESERVATION_LABELS[reservationStatus]}`,
        onClear: () => setReservationFilter("all"),
      });
    }

    if (params.customerId) {
      const customerName =
        customerNameById.get(params.customerId) ??
        customerLabelById.get(params.customerId) ??
        params.customerId;
      filters.push({
        id: "customer",
        label: `Customer: ${customerName}`,
        onClear: () => setCustomerFilter(undefined),
      });
    }

    if (params.warehouseId) {
      const warehouseName =
        warehouseNameById.get(params.warehouseId) ??
        warehouseLabelById.get(params.warehouseId) ??
        params.warehouseId;
      filters.push({
        id: "warehouse",
        label: `Warehouse: ${warehouseName}`,
        onClear: () => setWarehouseFilter(undefined),
      });
    }

    if (startDateFrom) {
      filters.push({
        id: "startDateFrom",
        label: `Start from: ${formatDate(startDateFrom)}`,
        onClear: () => setDateRange(undefined, startDateTo),
      });
    }

    if (startDateTo) {
      filters.push({
        id: "startDateTo",
        label: `Start to: ${formatDate(startDateTo)}`,
        onClear: () => setDateRange(startDateFrom, undefined),
      });
    }

    return filters;
  }, [
    params.search,
    params.status,
    params.customerId,
    params.warehouseId,
    reservationStatus,
    startDateFrom,
    startDateTo,
    customerNameById,
    customerLabelById,
    warehouseNameById,
    warehouseLabelById,
    setLocalSearch,
    setSearch,
    setStatusFilter,
    setReservationFilter,
    setCustomerFilter,
    setWarehouseFilter,
    setDateRange,
  ]);

  if (isError) {
    return (
      <div
        className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
        role="alert"
      >
        <p className="text-sm font-medium">Failed to load rental orders</p>
        <p className="text-sm text-muted-foreground">{error?.message ?? "An error occurred."}</p>
        <AppButton variant="outline" onClick={() => void refetch()}>
          Try again
        </AppButton>
      </div>
    );
  }

  return (
    <>
      <DataTableShell
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        isLoading={isLoading}
        density="compact"
        toolbar={
          <div className="space-y-3">
            <RentalOrderStageTabs
              value={!params.stage || params.stage === "active" ? "all" : params.stage}
              onChange={(value) => setStage(value === "all" ? undefined : value)}
              counts={tabCounts}
            />
            {params.stage === "upcoming" ? (
              <RentalOrderReservationFilterChips
                value={reservationStatus}
                onChange={setReservationFilter}
                counts={reservationCounts}
              />
            ) : null}
            <ActiveFilters filters={activeFilters} onClearAll={clearAllFilters} />
          </div>
        }
        search={
          <SearchInput
            value={localSearch}
            onChange={setLocalSearch}
            placeholder="Search by order number or notes..."
            className="w-full sm:max-w-xs"
            aria-label="Search rental orders"
          />
        }
        filters={
          <>
            <Select
              value={params.customerId ?? "all"}
              onValueChange={(value) => {
                if (!value || value === "all") {
                  setCustomerFilter(undefined);
                  return;
                }

                setCustomerFilter(value);
              }}
            >
              <SelectTrigger className="w-full sm:w-48" aria-label="Filter by customer">
                <SelectValue placeholder="Customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All customers</SelectItem>
                {customerOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={params.warehouseId ?? "all"}
              onValueChange={(value) => {
                if (!value || value === "all") {
                  setWarehouseFilter(undefined);
                  return;
                }

                setWarehouseFilter(value);
              }}
            >
              <SelectTrigger className="w-full sm:w-48" aria-label="Filter by warehouse">
                <SelectValue placeholder="Warehouse" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All warehouses</SelectItem>
                {warehouseOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <DateRangeFilter
              label="Rental start date"
              from={startDateFrom}
              to={startDateTo}
              onChange={setDateRange}
              presets="both"
            />
          </>
        }
        actions={
          <AppButton
            variant="outline"
            size="icon-sm"
            onClick={handleRefresh}
            loading={isFetching && !isLoading}
            aria-label="Refresh rental order list"
            title="Refresh"
          >
            <RefreshCwIcon aria-hidden="true" />
          </AppButton>
        }
        emptyState={
          <EmptyState
            title={params.stage === "late" && !params.search ? "No late orders. Everything out is on time." : "No rental orders found"}
            description={
              hasFilters
                ? "Try adjusting your search or filters."
                : "Get started by creating your first rental order."
            }
            action={
              hasFilters ? (
                <AppButton variant="outline" onClick={clearAllFilters}>
                  Clear filters
                </AppButton>
              ) : canCreate ? (
                <Link href={ROUTES.rentalOrdersNew}>
                  <EmptyStateActionButton>Create an order</EmptyStateActionButton>
                </Link>
              ) : undefined
            }
          />
        }
        loadingState={<LoadingState label="Loading rental orders..." />}
        pagination={
          data?.meta ? <DataPagination meta={data.meta} onPageChange={setPage} /> : null
        }
      />

      <ConfirmRentalOrderDialog
        order={confirmTarget}
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmTarget(null);
          }
        }}
      />

      <ReserveRentalOrderDialog
        order={reserveTarget}
        open={Boolean(reserveTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReserveTarget(null);
          }
        }}
      />

      <CancelRentalOrderDialog
        order={cancelTarget}
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null);
          }
        }}
      />
    </>
  );
}
