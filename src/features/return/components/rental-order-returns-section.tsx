"use client";

import Link from "next/link";
import { AppButton } from "@/components/design-system/button";
import { SectionCard } from "@/components/design-system/card";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import { formatDate } from "@/lib/utils";
import { ReturnStatusBadge } from "./return-status-badge";
import { useReturnPermissions, useReturns } from "../hooks";
import { getReturnTotalQuantity, isRentalOrderEligibleForReturnCreate } from "../mappers";

type RentalOrderReturnsSectionProps = {
  rentalOrderId: string;
  orderStatus: string;
};

export function RentalOrderReturnsSection({
  rentalOrderId,
  orderStatus,
}: RentalOrderReturnsSectionProps) {
  const { canRead, canCreate } = useReturnPermissions();
  const { data, isLoading } = useReturns({
    rentalOrderId,
    pageSize: 100,
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  if (!canRead) {
    return null;
  }

  const returns = data?.items ?? [];
  const totalCount = data?.meta.total ?? 0;
  const recentReturns = returns.slice(0, 5);
  const openReturns = returns.filter(
    (record) =>
      record.status === "DRAFT" ||
      record.status === "RECEIVED" ||
      record.status === "INSPECTED",
  ).length;
  const totalUnits = returns.reduce(
    (sum, record) => sum + getReturnTotalQuantity(record),
    0,
  );
  const canCreateReturn = canCreate && isRentalOrderEligibleForReturnCreate(orderStatus);

  return (
    <SectionCard
      title="Returns"
      actions={
        <div className="flex flex-wrap gap-2">
          {canCreateReturn ? (
            <AppButton
              size="sm"
              render={<Link href={`${ROUTES.returnsNew}?rentalOrderId=${rentalOrderId}`} />}
            >
              Receive back
            </AppButton>
          ) : null}
          {totalCount > 0 ? (
            <AppButton
              variant="outline"
              size="sm"
              render={<Link href={`${ROUTES.returns}?rentalOrderId=${rentalOrderId}`} />}
            >
              View all
            </AppButton>
          ) : null}
        </div>
      }
    >
      {isLoading ? (
        <LoadingState label="Loading returns..." />
      ) : totalCount === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canCreateReturn
            ? "Nothing has come back yet. Record a return when the items arrive."
            : "Nothing has come back yet."}
        </p>
      ) : (
        <>
          {/* One line instead of three number boxes (UI revamp step 5). */}
          <p className="mb-3 text-sm text-muted-foreground">
            {totalCount} {totalCount === 1 ? "return" : "returns"} ·{" "}
            {totalUnits.toLocaleString()} units back
            {openReturns > 0 ? ` · ${openReturns} still to check` : ""}
            {totalCount > returns.length ? " (latest 100 counted)" : ""}
          </p>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-[length:var(--text-small)] text-muted-foreground">
                  <th className="px-3 py-2 font-medium" scope="col">
                    Return
                  </th>
                  <th className="px-3 py-2 font-medium" scope="col">
                    Return date
                  </th>
                  <th className="px-3 py-2 font-medium" scope="col">
                    Status
                  </th>
                  <th className="px-3 py-2 font-medium text-right" scope="col">
                    Units
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentReturns.map((record) => (
                  <tr key={record.id} className="border-b last:border-b-0">
                    <td className="px-3 py-2">
                      <Link
                        href={ROUTES.returnDetail(record.id)}
                        className="font-medium text-primary hover:underline"
                      >
                        {record.returnNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{formatDate(record.returnDate)}</td>
                    <td className="px-3 py-2">
                      <ReturnStatusBadge status={record.status} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {getReturnTotalQuantity(record).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </>
      )}
    </SectionCard>
  );
}
