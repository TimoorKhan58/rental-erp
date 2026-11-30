"use client";

import { cn, formatCurrency, formatDate, pluralWord } from "@/lib/utils";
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
  /**
   * Show how much stock is held per line. Only useful until the items are
   * sent out; afterwards "0 / 15 held" on a finished order just confuses.
   */
  showReservation?: boolean;
  /** The order's own dates: a line only repeats its dates when they differ. */
  orderStartDate?: string;
  orderEndDate?: string;
  className?: string;
};

const sameDay = (a?: string, b?: string) => Boolean(a && b && a.slice(0, 10) === b.slice(0, 10));

export function RentalOrderLineItemsTable({
  items,
  productLabelById,
  productNameById,
  showReservation = true,
  orderStartDate,
  orderEndDate,
  className,
}: RentalOrderLineItemsTableProps) {
  const resolveProductName = (productId: string) =>
    productNameById?.get(productId) ?? productLabelById.get(productId) ?? productId;

  const orderTotal = items.reduce((sum, item) => sum + calculateLineSubtotal(item), 0);

  /** Dates under the product name, only when this line differs from the order. */
  const ownDates = (item: RentalOrderItemResponse) =>
    orderStartDate && sameDay(item.startDate, orderStartDate) && sameDay(item.endDate, orderEndDate)
      ? null
      : `${formatDate(item.startDate)} – ${formatDate(item.endDate)}`;

  return (
    <div className={cn("space-y-3", className)}>
      {/* Phones: one row per product, no sideways scrolling. */}
      <ul className="divide-y divide-border rounded-lg border border-border md:hidden">
        {items.map((item) => {
          const remaining = getRemainingReserveQuantity(item);
          const dates = ownDates(item);
          return (
            <li key={item.id} className="space-y-1.5 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-medium">{resolveProductName(item.productId)}</p>
                <p className="shrink-0 font-medium tabular-nums">
                  {formatCurrency(calculateLineSubtotal(item))}
                </p>
              </div>
              <p className="text-sm text-muted-foreground tabular-nums">
                {item.quantity} × {formatCurrency(item.dailyRate)} × {item.numberOfDays}{" "}
                {pluralWord(item.numberOfDays, "day")}
                {dates ? ` · ${dates}` : ""}
              </p>
              {showReservation ? (
                <div className="space-y-1 pt-1">
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {item.reservedQuantity} of {item.quantity} held
                    {remaining > 0 ? (
                      <span className="text-warning-foreground"> · {remaining} still to hold</span>
                    ) : null}
                  </p>
                  <RentalOrderReservationProgressBar reserved={item.reservedQuantity} total={item.quantity} />
                </div>
              ) : null}
            </li>
          );
        })}
        <li className="flex items-center justify-between p-3">
          <span className="font-medium">Order total</span>
          <span className="font-heading text-base font-semibold tabular-nums">
            {formatCurrency(orderTotal)}
          </span>
        </li>
      </ul>

      <div
        role="region"
        aria-label="Items"
        tabIndex={0}
        className="hidden overflow-x-auto rounded-lg border border-border focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none md:block"
      >
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-[length:var(--text-small)] text-muted-foreground">
              <th className="px-3 py-2.5 font-medium" scope="col">
                Product
              </th>
              {showReservation ? (
                <th className="px-3 py-2.5 font-medium" scope="col">
                  Held
                </th>
              ) : null}
              <th className="px-3 py-2.5 text-right font-medium" scope="col">
                Qty
              </th>
              <th className="px-3 py-2.5 text-right font-medium" scope="col">
                Daily rate
              </th>
              <th className="px-3 py-2.5 text-right font-medium" scope="col">
                Days
              </th>
              <th className="px-3 py-2.5 text-right font-medium" scope="col">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const remaining = getRemainingReserveQuantity(item);
              const dates = ownDates(item);
              return (
                <tr key={item.id} className="border-b border-border last:border-b-0">
                  <td className="px-3 py-2.5">
                    <p className="font-medium">{resolveProductName(item.productId)}</p>
                    {dates ? <p className="text-xs text-muted-foreground">{dates}</p> : null}
                  </td>
                  {showReservation ? (
                    <td className="px-3 py-2.5">
                      <div className="min-w-[8rem] space-y-1.5">
                        <p className="text-xs tabular-nums">
                          <span className="font-medium">{item.reservedQuantity}</span>
                          <span className="text-muted-foreground"> of {item.quantity}</span>
                          {remaining > 0 ? (
                            <span className="text-warning-foreground"> · {remaining} to hold</span>
                          ) : null}
                        </p>
                        <RentalOrderReservationProgressBar
                          reserved={item.reservedQuantity}
                          total={item.quantity}
                        />
                      </div>
                    </td>
                  ) : null}
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(item.dailyRate)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{item.numberOfDays}</td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                    {formatCurrency(calculateLineSubtotal(item))}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-border">
              <td colSpan={showReservation ? 5 : 4} className="px-3 py-2.5 text-right font-medium">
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
