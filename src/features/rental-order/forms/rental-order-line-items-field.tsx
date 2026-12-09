"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";
import {
  CheckboxField,
  ComboboxField,
  DatePickerField,
  NumberField,
  StepperField,
} from "@/components/design-system/form";
import { AppButton } from "@/components/design-system/button";
import { cn, formatCurrency } from "@/lib/utils";
import { calculateRentalDays } from "../mappers";
import type { CreateRentalOrderFormValues } from "../schemas";
import { DateAwareAvailabilityHint } from "../components/date-aware-availability-hint";
import { calendarDayToIso } from "@/lib/utils/local-date";

type RentalOrderLineItemsFieldProps = {
  productOptions: Array<{ id: string; label: string; keywords?: string; rate?: number }>;
  startDate?: string;
  endDate?: string;
  excludeRentalOrderId?: string;
  /** New order's look: each line in its own box, a − / + quantity, a dashed add button. */
  boxed?: boolean;
};

function createEmptyLineItem(startDate: string, endDate: string) {
  return {
    productId: "",
    quantity: 1,
    dailyRate: 0,
    useCustomDates: false,
    startDate,
    endDate,
  };
}

/**
 * The items on an order, one compact row each (UI revamp step 6): product,
 * quantity, daily rate and the line amount side by side, with how many are
 * free right under the product. Picking a product fills its daily rate.
 */
export function RentalOrderLineItemsField({
  productOptions,
  startDate,
  endDate,
  excludeRentalOrderId,
  boxed = false,
}: RentalOrderLineItemsFieldProps) {
  const form = useFormContext<CreateRentalOrderFormValues>();
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watchedStartDate = form.watch("startDate");
  const watchedEndDate = form.watch("endDate");
  const warehouseId = form.watch("warehouseId");
  const items = form.watch("items");
  const itemsError = form.formState.errors.items;
  const itemsRootError =
    itemsError && typeof itemsError === "object" && "message" in itemsError
      ? String(itemsError.message ?? "")
      : itemsError?.root?.message;

  const orderStartDate = startDate ?? watchedStartDate;
  const orderEndDate = endDate ?? watchedEndDate;
  const defaultRentalDays = useMemo(() => {
    if (!orderStartDate || !orderEndDate) {
      return 1;
    }
    return calculateRentalDays(orderStartDate, orderEndDate);
  }, [orderStartDate, orderEndDate]);

  // Lines without their own dates follow the order's dates.
  useEffect(() => {
    if (!orderStartDate || !orderEndDate) {
      return;
    }

    const currentItems = form.getValues("items") ?? [];
    let changed = false;

    const nextItems = currentItems.map((item) => {
      if (item.useCustomDates) {
        return item;
      }

      if (item.startDate === orderStartDate && item.endDate === orderEndDate) {
        return item;
      }

      changed = true;
      return {
        ...item,
        startDate: orderStartDate,
        endDate: orderEndDate,
      };
    });

    if (changed) {
      form.setValue("items", nextItems, { shouldDirty: true });
    }
  }, [form, orderEndDate, orderStartDate]);

  // Picking a product fills its daily price (still editable). Lines loaded
  // with the form keep their saved rate.
  const rateByProduct = useMemo(
    () => new Map(productOptions.map((option) => [option.id, option.rate])),
    [productOptions],
  );
  const seenProducts = useRef<Array<string | undefined> | null>(null);
  useEffect(() => {
    const current = (items ?? []).map((item) => item?.productId || undefined);
    const previous = seenProducts.current;
    seenProducts.current = current;
    if (previous === null) return;
    current.forEach((productId, index) => {
      if (!productId || productId === previous[index]) return;
      const rate = rateByProduct.get(productId);
      if (rate !== undefined && rate > 0) {
        form.setValue(`items.${index}.dailyRate`, rate, { shouldDirty: true, shouldValidate: true });
      }
    });
  }, [items, rateByProduct, form]);

  const addLine = () =>
    append(
      createEmptyLineItem(
        orderStartDate || calendarDayToIso(new Date()),
        orderEndDate || calendarDayToIso(new Date(Date.now() + 24 * 60 * 60 * 1000)),
      ),
    );

  const selectOptions = productOptions.map((option) => ({
    value: option.id,
    label: option.label,
    keywords: option.keywords,
  }));

  return (
    <div className="space-y-3">
      {itemsRootError ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
          {itemsRootError}
        </p>
      ) : null}

      <ul className={boxed ? "space-y-3" : "divide-y divide-border rounded-lg border border-border"}>
        {fields.map((field, index) => {
          const line = items?.[index];
          const lineDays =
            line?.startDate && line?.endDate
              ? calculateRentalDays(line.startDate, line.endDate)
              : defaultRentalDays;
          const amount = (line?.quantity || 0) * (line?.dailyRate || 0) * lineDays;

          return (
            <li
              key={field.id}
              className={boxed ? "space-y-3 rounded-lg border border-border bg-muted/30 p-3 md:p-4" : "space-y-2 p-3"}
            >
              <div
                className={cn(
                  "grid grid-cols-2 items-start gap-x-3 gap-y-2",
                  boxed
                    ? "sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_7rem_2rem]"
                    : "sm:grid-cols-[minmax(0,1fr)_6rem_7.5rem_7rem_2rem]",
                )}
              >
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <ComboboxField
                    control={form.control}
                    name={`items.${index}.productId`}
                    label={`Item ${index + 1}`}
                    placeholder="Search and pick an item"
                    searchPlaceholder="Search items..."
                    options={selectOptions}
                  />
                </div>
                {boxed ? (
                  <StepperField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    label="Qty"
                    min={1}
                    className="[&_[role=group]]:h-8 [&_[role=group]]:rounded-md [&_[role=group]]:bg-card [&_[role=group]_button]:w-8"
                  />
                ) : (
                  <NumberField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    label="Qty"
                    min={1}
                    step={1}
                  />
                )}
                <NumberField
                  control={form.control}
                  name={`items.${index}.dailyRate`}
                  label="Rate / day"
                  min={0.01}
                  step={0.01}
                />
                <div className="space-y-2 sm:text-right">
                  <p className="text-sm font-medium text-muted-foreground">Amount</p>
                  <p className="flex h-8 items-center text-sm font-semibold tabular-nums sm:justify-end">
                    {formatCurrency(amount)}
                  </p>
                  <p className="-mt-1.5 text-[length:var(--text-caption)] text-muted-foreground tabular-nums">
                    {lineDays} {lineDays === 1 ? "day" : "days"}
                  </p>
                </div>
                <div className="flex items-end justify-end sm:h-full sm:items-start sm:pt-7">
                  <AppButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => remove(index)}
                    disabled={fields.length <= 1}
                    aria-label={`Remove item ${index + 1}`}
                    title={fields.length <= 1 ? "An order needs at least one item" : `Remove item ${index + 1}`}
                  >
                    <Trash2Icon className="size-4" />
                  </AppButton>
                </div>
              </div>

              <DateAwareAvailabilityHint
                productId={line?.productId}
                warehouseId={warehouseId}
                startDate={line?.startDate}
                endDate={line?.endDate}
                excludeRentalOrderId={excludeRentalOrderId}
                requestedQuantity={line?.quantity}
              />

              <CheckboxField
                control={form.control}
                name={`items.${index}.useCustomDates`}
                label="Different dates for this item"
              />
              {line?.useCustomDates ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <DatePickerField control={form.control} name={`items.${index}.startDate`} label="From" />
                  <DatePickerField
                    control={form.control}
                    name={`items.${index}.endDate`}
                    label="To"
                    minDate={line.startDate}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {boxed ? (
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-primary/40 px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={addLine}
        >
          <PlusIcon className="size-4" aria-hidden="true" />
          Add another item
        </button>
      ) : (
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          leftIcon={<PlusIcon className="size-4" aria-hidden="true" />}
          onClick={addLine}
        >
          Add another item
        </AppButton>
      )}
    </div>
  );
}
