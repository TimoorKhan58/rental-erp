"use client";

import { useFormContext } from "react-hook-form";
import {
  CalendarDaysIcon,
  CheckIcon,
  ClipboardListIcon,
  InfoIcon,
  PackageCheckIcon,
  PackageIcon,
  SaveIcon,
  UserIcon,
  WarehouseIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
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
  /** "Confirm and hold stock" is on: the save button says so with its icon. */
  holdStock?: boolean;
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
  holdStock = false,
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
      {/* Desktop sticky panel. Edit order keeps its earlier look; New order has the redesign. */}
      {mode === "edit" ? (
          <Card className="hidden border-border lg:block">
            <CardContent className="space-y-4 p-4">
              <div>
                <p className="text-[length:var(--text-caption)] font-semibold text-muted-foreground">
                  Order summary
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {mode === "edit" && orderNumber ? orderNumber : "New order"}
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
      ) : (
          <Card className="hidden gap-0 overflow-hidden border-border py-0 shadow-sm lg:flex">
            <div className="flex items-center gap-3 bg-primary px-4 py-4 text-primary-foreground">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
                <ClipboardListIcon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-base font-semibold leading-tight text-primary-foreground">Order summary</h2>
                <p className="text-xs text-primary-foreground/80">
                  Review the order before saving.
                </p>
              </div>
            </div>

            <CardContent className="space-y-4 p-4">
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  New order
                </p>
                <ul className="space-y-1.5" aria-label="What the order needs">
                  {steps.map((step) => (
                    <li key={step.id} className="flex items-center gap-2 text-sm">
                      <span
                        className={
                          step.done
                            ? "flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
                            : "size-4 rounded-full border border-border bg-card"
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
              </div>

              <dl className="space-y-2.5 border-t border-border pt-3 text-sm">
                <SummaryRow icon={UserIcon} label="Customer">
                  <span className="block max-w-[11rem] truncate">{customerLabel || "—"}</span>
                </SummaryRow>
                <SummaryRow icon={WarehouseIcon} label="Warehouse">
                  <span className="block max-w-[11rem] truncate">{warehouseLabel || "—"}</span>
                </SummaryRow>
                <SummaryRow icon={CalendarDaysIcon} label="Period">
                  {rentalDays > 0 ? `${rentalDays} day${rentalDays === 1 ? "" : "s"}` : "—"}
                  {values.startDate && values.endDate ? (
                    <span className="block text-[length:var(--text-caption)] font-normal text-muted-foreground">
                      {formatDate(values.startDate)} – {formatDate(values.endDate)}
                    </span>
                  ) : null}
                </SummaryRow>
                <SummaryRow icon={PackageIcon} label="Items">
                  {itemCount} · {unitCount} {unitCount === 1 ? "unit" : "units"}
                </SummaryRow>
              </dl>

              <div className="rounded-lg border border-primary/15 bg-primary/5 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">Estimated total</p>
                  <p className="font-heading text-xl font-semibold tabular-nums text-primary">
                    {formatCurrency(orderTotal)}
                  </p>
                </div>
                <p className="mt-1 text-[length:var(--text-caption)] text-muted-foreground">
                  Quantity × daily rate × days, before tax and discounts.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <AppButton
                  type="submit"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                  leftIcon={
                    holdStock ? (
                      <PackageCheckIcon className="size-4" aria-hidden="true" />
                    ) : (
                      <SaveIcon className="size-4" aria-hidden="true" />
                    )
                  }
                >
                  {submitLabel}
                </AppButton>
                <AppButton
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  leftIcon={<XIcon className="size-4" aria-hidden="true" />}
                  onClick={onCancel}
                >
                  Cancel
                </AppButton>
                <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[length:var(--text-caption)] text-muted-foreground">
                  <InfoIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  {ready ? "Ready. " : ""}Press Ctrl + Enter to save.
                </p>
              </div>
            </CardContent>
          </Card>
      )}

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

/** One line of the summary: an icon and name on the left, the value on the right. */
function SummaryRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0 text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}
