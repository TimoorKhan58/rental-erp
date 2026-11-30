"use client";

import { cn, formatCurrency, formatDate } from "@/lib/utils";
import {
  calculateLineSubtotal,
  getRemainingReserveQuantity,
} from "../mappers";
import { RentalOrderReservationProgressBar } from "./rental-order-reservation-progress-bar";
import type { RentalOrderItemResponse } from "../types";

type RentalOrderLineItemsTableProps = {
  items: RentalOrderItemResponse[];
  productLabelById: Map<string, string>;
  productNameById?: Map<string, string>;
  className?: string;
};

export function RentalOrderLineItemsTable({
  items,
  productLabelById,
  productNameById,
  className,
}: RentalOrderLineItemsTableProps) {
  const resolveProductName = (productId: string) =>
    productNameById?.get(productId) ?? productLabelById.get(productId) ?? productId;

  const orderTotal = items.reduce(
    (sum, item) => sum + calculateLineSubtotal(item),
    0,
  );

  return (
    <div className={cn("space-y-3", className)}>
      <div className="space-y-3 md:hidden">
        {items.map((item) => {
          const subtotal = calculateLineSubtotal(item);
          const remaining = getRemainingReserveQuantity(item);

          return (
            <article
              key={item.id}
              className="rounded-xl border border-border/60 bg-card p-4 shadow-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{resolveProductName(item.productId)}</p>
                  {remaining > 0 ? (
                    <p className="mt-0.5 text-xs text-warning-foreground">
                      {remaining.toLocaleString()} remaining to reserve
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 font-medium tabular-nums">
                  {formatCurrency(subtotal)}
                </p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Period</dt>
                  <dd className="font-medium">
                    {item.numberOfDays} day{item.numberOfDays === 1 ? "" : "s"}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {formatDate(item.startDate)} – {formatDate(item.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Qty / Rate</dt>
                  <dd className="tabular-nums">
                    {item.quantity} · {formatCurrency(item.dailyRate)}/day
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="mb-1 text-xs text-muted-foreground">Reservation</dt>
                  <dd className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="font-medium">{item.reservedQuantity}</span>
                      <span className="text-muted-foreground">/ {item.quantity}</span>
                    </div>
                    <RentalOrderReservationProgressBar
                      reserved={item.reservedQuantity}
                      total={item.quantity}
                    />
                  </dd>
                </div>
              </dl>
            </article>
          );
        })}

        <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
          <span className="font-medium">Order total</span>
          <span className="font-heading text-base font-semibold tabular-nums">
            {formatCurrency(orderTotal)}
          </span>
        </div>
      </div>

      <div
        role="region"
        aria-label="Items"
        tabIndex={0}
        className="hidden overflow-x-auto rounded-xl border border-border/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none md:block"
      >
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-left">
              <th className="px-3 py-2.5 font-medium" scope="col">
                Product
              </th>
              <th className="px-3 py-2.5 font-medium" scope="col">
                Rental period
              </th>
              <th className="px-3 py-2.5 font-medium" scope="col">
                Reservation
              </th>
              <th className="px-3 py-2.5 font-medium text-right" scope="col">
                Qty
              </th>
              <th className="px-3 py-2.5 font-medium text-right" scope="col">
                Daily rate
              </th>
              <th className="px-3 py-2.5 font-medium text-right" scope="col">
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const subtotal = calculateLineSubtotal(item);
              const remaining = getRemainingReserveQuantity(item);

              return (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0 transition-colors hover:bg-muted/20"
                >
                  <td className="px-3 py-2.5">
                    <p className="font-medium">{resolveProductName(item.productId)}</p>
                    {remaining > 0 ? (
                      <p className="text-xs text-warning-foreground">
                        {remaining.toLocaleString()} remaining to reserve
                      </p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {item.numberOfDays} day{item.numberOfDays === 1 ? "" : "s"}
                    </p>
                    <p>
                      {formatDate(item.startDate)} – {formatDate(item.endDate)}
                    </p>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="min-w-[8rem] space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="font-medium">{item.reservedQuantity}</span>
                        <span className="text-muted-foreground">/ {item.quantity}</span>
                      </div>
                      <RentalOrderReservationProgressBar
                        reserved={item.reservedQuantity}
                        total={item.quantity}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatCurrency(item.dailyRate)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                    {formatCurrency(subtotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-muted/20">
              <td colSpan={5} className="px-3 py-2.5 text-right font-medium">
                Order total
              </td>
              <td className="px-3 py-2.5 text-right font-heading text-base font-semibold tabular-nums">
                {formatCurrency(orderTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
