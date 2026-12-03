"use client";

import Link from "next/link";

import { ROUTES } from "@/config/routes";
import { cn, formatCurrency } from "@/lib/utils";

import { calculateLineSubtotal, getRemainingQuantity } from "../mappers";
import type { ProcurementResponse } from "../types";

type ProcurementItemsListProps = {
  procurement: ProcurementResponse;
  productLabelById: ReadonlyMap<string, string>;
};

/** How much of one line has arrived: a short bar and plain words. */
function ArrivalStatus({ received, ordered }: { received: number; ordered: number }) {
  const remaining = Math.max(0, ordered - received);
  const done = remaining === 0 && ordered > 0;
  return (
    <div className="min-w-28 space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="tabular-nums text-foreground">
          {received.toLocaleString()} / {ordered.toLocaleString()}
        </span>
        <span className={cn("font-medium", done ? "text-success" : received > 0 ? "text-primary" : "text-muted-foreground")}>
          {done ? "All in" : received > 0 ? `${remaining.toLocaleString()} to come` : "Not yet"}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={cn("h-full rounded-full", done ? "bg-success" : "bg-primary")}
          style={{ width: `${ordered > 0 ? Math.min(100, (received / ordered) * 100) : 0}%` }}
        />
      </div>
    </div>
  );
}

function productLabel(label: string | undefined, fallback: string) {
  const text = label ?? fallback;
  const split = text.indexOf(" — ");
  return split > 0
    ? { code: text.slice(0, split), name: text.slice(split + 3) }
    : { code: null, name: text };
}

/** The purchase's lines: a table on wide screens, simple cards on a phone. */
export function ProcurementItemsList({ procurement, productLabelById }: ProcurementItemsListProps) {
  const lines = procurement.items.map((item) => ({
    item,
    label: productLabel(productLabelById.get(item.productId), item.productId),
    subtotal: calculateLineSubtotal(item),
    remaining: getRemainingQuantity(item),
  }));

  return (
    <>
      <div className="hidden overflow-hidden rounded-lg border sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium" scope="col">Product</th>
              <th className="px-3 py-2 font-medium" scope="col">Arrived</th>
              <th className="px-3 py-2 text-right font-medium" scope="col">Qty</th>
              <th className="px-3 py-2 text-right font-medium" scope="col">Unit cost</th>
              <th className="px-3 py-2 text-right font-medium" scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ item, label, subtotal }) => (
              <tr key={item.id} className="border-b align-middle last:border-b-0 hover:bg-muted/30">
                <td className="px-3 py-3">
                  <Link href={ROUTES.productDetail(item.productId)} className="font-medium hover:text-primary hover:underline">
                    {label.name}
                  </Link>
                  {label.code ? <p className="text-xs text-muted-foreground">{label.code}</p> : null}
                </td>
                <td className="px-3 py-3">
                  <ArrivalStatus received={item.receivedQuantity} ordered={item.quantity} />
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{item.quantity.toLocaleString()}</td>
                <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{formatCurrency(item.unitCost)}</td>
                <td className="px-3 py-3 text-right font-medium tabular-nums">{formatCurrency(subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t bg-muted/20">
              <td colSpan={4} className="px-3 py-2.5 text-right font-medium">Order total</td>
              <td className="px-3 py-2.5 text-right text-base font-semibold tabular-nums">
                {formatCurrency(procurement.orderTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ul className="space-y-3 sm:hidden">
        {lines.map(({ item, label, subtotal }) => (
          <li key={item.id} className="space-y-3 rounded-lg border p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={ROUTES.productDetail(item.productId)} className="font-medium hover:text-primary hover:underline">
                  {label.name}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {label.code ? `${label.code} · ` : ""}
                  {item.quantity.toLocaleString()} × {formatCurrency(item.unitCost)}
                </p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums">{formatCurrency(subtotal)}</p>
            </div>
            <ArrivalStatus received={item.receivedQuantity} ordered={item.quantity} />
          </li>
        ))}
        <li className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5 text-sm">
          <span className="font-medium">Order total</span>
          <span className="text-base font-semibold tabular-nums">{formatCurrency(procurement.orderTotal)}</span>
        </li>
      </ul>
    </>
  );
}
