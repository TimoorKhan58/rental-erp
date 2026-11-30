"use client";

import { useFormContext } from "react-hook-form";
import { CheckIcon } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  calculateOrderTotal,
  calculateRentalDays,
} from "../mappers";
import type { CreateRentalOrderFormValues } from "../schemas";
import { AppButton } from "@/components/design-system/button";
import { Card, CardContent } from "@/components/ui/card";

type RentalOrderFormSummaryProps = {
  mode: "create" | "edit";
  orderNumber?: string;
  isSubmitting?: boolean;
  submitLabel: string;
  onCancel: () => void;
  customerLabel?: string;
  warehouseLabel?: string;
};

/**
 * Sticky operational summary — presents form values + existing line total helpers.
 * Does not invent pricing rules beyond calculateOrderTotal already used by the form.
 */
export function RentalOrderFormSummary({
  mode,
  orderNumber,
  isSubmitting = false,
  submitLabel,
  onCancel,
  customerLabel,
  warehouseLabel,
}: RentalOrderFormSummaryProps) {
  const form = useFormContext<CreateRentalOrderFormValues>();
  const values = form.watch();
  const items = values.items ?? [];
  const filledItems = items.filter((item) => Boolean(item.productId));
  const rentalDays =
    values.startDate && values.endDate
      ? calculateRentalDays(values.startDate, values.endDate)
      : 0;
  const orderTotal = calculateOrderTotal(filledItems);
  const itemCount = filledItems.length;
  const unitCount = filledItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  // What the order still needs, ticked off as it is filled in (UI revamp
  // step 6). The old numbered list looked "current" for steps already done.
  const steps = [
    { id: "customer", label: "Customer", done: Boolean(values.customerId) },
    { id: "warehouse", label: "Warehouse", done: Boolean(values.warehouseId) },
    { id: "dates", label: "Dates", done: Boolean(values.startDate && values.endDate) },
    { id: "items", label: "At least one item", done: filledItems.length > 0 },
  ];
  const ready = steps.every((step) => step.done);

  return (
    <>
      {/* Desktop sticky panel */}
      <Card className="hidden border-border lg:block">
        <CardContent className="space-y-4 p-4">
          <div>
            <p className="text-[length:var(--text-caption)] font-semibold text-muted-foreground">
              Order summary
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {mode === "edit" && orderNumber ? orderNumber : "New rental order"}
            </p>
          </div>

          <ul className="space-y-1.5" aria-label="What the order needs">
            {steps.map((step) => (
              <li key={step.id} className="flex items-center gap-2 text-sm">
                <span
                  className={
                    step.done
                      ? "flex size-4 items-center justify-center rounded-full bg-success text-white"
                      : "size-4 rounded-full border border-border"
                  }
                  aria-hidden="true"
                >
                  {step.done ? <CheckIcon className="size-3" /> : null}
                </span>
                <span className={step.done ? "text-foreground" : "text-muted-foreground"}>
                  {step.label}
                </span>
                <span className="sr-only">{step.done ? "(done)" : "(still needed)"}</span>
              </li>
            ))}
          </ul>

          <dl className="space-y-2 border-t border-border pt-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Customer</dt>
              <dd className="max-w-[10rem] truncate text-right font-medium">
                {customerLabel || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Warehouse</dt>
              <dd className="max-w-[10rem] truncate text-right font-medium">
                {warehouseLabel || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Period</dt>
              <dd className="text-right font-medium tabular-nums">
                {rentalDays > 0 ? `${rentalDays} day${rentalDays === 1 ? "" : "s"}` : "—"}
                {values.startDate && values.endDate ? (
                  <span className="block text-[length:var(--text-caption)] font-normal text-muted-foreground">
                    {formatDate(values.startDate)} – {formatDate(values.endDate)}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Items</dt>
              <dd className="font-medium tabular-nums">
                {itemCount} · {unitCount} {unitCount === 1 ? "unit" : "units"}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-border pt-2">
              <dt className="font-medium">Estimated total</dt>
              <dd className="font-heading text-lg font-semibold tabular-nums">
                {formatCurrency(orderTotal)}
              </dd>
            </div>
          </dl>
          <p className="text-[length:var(--text-caption)] text-muted-foreground">
            Quantity × daily rate × days, before tax and discounts.
          </p>

          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <AppButton
              type="submit"
              loading={isSubmitting}
              className="w-full"
            >
              {submitLabel}
            </AppButton>
            <AppButton type="button" variant="outline" className="w-full" onClick={onCancel}>
              Cancel
            </AppButton>
            <p className="text-center text-[length:var(--text-caption)] text-muted-foreground">
              {ready ? "Ready. " : ""}Press Ctrl + Enter to save.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Mobile compact bar */}
      <div className="fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t border-border bg-card p-3 lg:hidden">
        <div className="mx-auto flex w-full max-w-none items-center gap-3 px-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[length:var(--text-caption)] text-muted-foreground">
              {itemCount} {itemCount === 1 ? "item" : "items"} · {rentalDays ? `${rentalDays} ${rentalDays === 1 ? "day" : "days"}` : "no dates"}
            </p>
            <p className="font-heading text-base font-semibold tabular-nums">
              {formatCurrency(orderTotal)}
            </p>
          </div>
          <AppButton type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            size="sm"
            loading={isSubmitting}
          >
            {submitLabel}
          </AppButton>
        </div>
      </div>
    </>
  );
}
