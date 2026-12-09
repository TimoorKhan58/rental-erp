"use client";

import { calendarDayToIso, isoToCalendarDay } from "@/lib/utils/local-date";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PackageCheckIcon, PlusIcon, StickyNoteIcon } from "lucide-react";
import { AppForm, FormField } from "@/components/forms";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ComboboxField,
  DatePickerField,
  SelectField,
  TextAreaField,
} from "@/components/design-system/form";
import { AppButton } from "@/components/design-system/button";
import { Card, CardContent } from "@/components/ui/card";
import { CreateCustomerDialog } from "@/features/customer/dialogs";
import { useCustomerPermissions } from "@/features/customer/hooks";
import type { CustomerResponse } from "@/features/customer/types";
import {
  createRentalOrderFormSchema,
  updateRentalOrderFormSchema,
  type CreateRentalOrderFormValues,
  type UpdateRentalOrderFormValues,
} from "../schemas";
import { useRentalOrderFilterOptions } from "../hooks";
import { RentalOrderFormSummary } from "../components/rental-order-form-summary";
import { RentalOrderLineItemsField } from "./rental-order-line-items-field";
import { createSaveOnce, isSaveShortcut } from "./save-guard";
import { calculateRentalDays } from "../mappers";
import { cn } from "@/lib/utils";

type RentalOrderFormBaseProps = {
  onCancel: () => void;
  isSubmitting?: boolean;
};

type CreateRentalOrderFormProps = RentalOrderFormBaseProps & {
  mode: "create";
  defaultValues?: Partial<CreateRentalOrderFormValues>;
  onSubmit: (values: CreateRentalOrderFormValues) => void | Promise<void>;
};

type EditRentalOrderFormProps = RentalOrderFormBaseProps & {
  mode: "edit";
  orderNumber: string;
  excludeRentalOrderId?: string;
  defaultValues: UpdateRentalOrderFormValues;
  onSubmit: (values: UpdateRentalOrderFormValues) => void | Promise<void>;
};

export type RentalOrderFormProps = CreateRentalOrderFormProps | EditRentalOrderFormProps;

/** Today to tomorrow as whole calendar days, made when the form opens (R3). */
const DAY_MS = 86_400_000;

/**
 * When the start date moves past the end date, move the end to the day after
 * the start (QA: start 28 Nov with end still 20 Nov read "Nov 28 – Nov 20").
 */
export function endDateAfterStart(startDate?: string, endDate?: string): string | null {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate).getTime();
  if (Number.isNaN(start) || new Date(endDate).getTime() >= start) return null;
  return new Date(start + DAY_MS).toISOString();
}

/** The calendar day `days` after an ISO start date, as an ISO date. */
export function addDaysIso(startDate: string, days: number): string {
  const start = isoToCalendarDay(startDate);
  return calendarDayToIso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + days));
}

/** One-click rental lengths under the dates (UI revamp step 6). */
const LENGTH_CHOICES = [
  { days: 1, label: "1 day" },
  { days: 2, label: "2 days" },
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
] as const;

/** The warehouse picked on the last new order, remembered in this browser. */
const LAST_WAREHOUSE_KEY = "rentcore:new-order:warehouse";

function readLastWarehouse(): string | null {
  try {
    return window.localStorage.getItem(LAST_WAREHOUSE_KEY);
  } catch {
    return null;
  }
}

function rememberWarehouse(id: string) {
  try {
    window.localStorage.setItem(LAST_WAREHOUSE_KEY, id);
  } catch {
    // Private windows can refuse storage; the form still works.
  }
}

function createDefaults(): CreateRentalOrderFormValues {
  const now = new Date();
  const startDate = calendarDayToIso(now);
  const endDate = calendarDayToIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  return {
    orderNumber: "",
    customerId: "",
    warehouseId: "",
    startDate,
    endDate,
    bookInAdvance: false,
    remarks: "",
    items: [{ productId: "", quantity: 1, dailyRate: 0, useCustomDates: false, startDate, endDate }],
  };
}

type CustomerOption = { id: string; label: string; keywords?: string };

function mergeCustomerOptions(
  base: CustomerOption[],
  extra: CustomerOption[],
): CustomerOption[] {
  const byId = new Map<string, CustomerOption>();
  for (const option of [...extra, ...base]) {
    byId.set(option.id, option);
  }
  return Array.from(byId.values());
}

function customerToOption(customer: CustomerResponse): CustomerOption {
  return {
    id: customer.id,
    label: `${customer.customerCode} — ${customer.name}`,
    keywords: customer.phone,
  };
}

function SectionHeading({
  step,
  title,
  description,
}: {
  step: number;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="font-heading text-base font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

/** Numbered heading of a New order card: a round step number, title, hint. */
function StepCardHeading({
  step,
  title,
  description,
}: {
  step: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-sm"
        aria-hidden="true"
      >
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="font-heading text-base font-semibold tracking-tight md:text-lg">
          <span className="sr-only">Step {step}: </span>
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function RentalOrderForm(props: RentalOrderFormProps) {
  if (props.mode === "create") {
    return <CreateRentalOrderForm {...props} />;
  }

  return <EditRentalOrderForm {...props} />;
}

function CreateRentalOrderForm({
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: CreateRentalOrderFormProps) {
  const { customerOptions, warehouseOptions, productOptions } = useRentalOrderFilterOptions();
  const { canCreate: canCreateCustomer } = useCustomerPermissions();
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [extraCustomerOptions, setExtraCustomerOptions] = useState<CustomerOption[]>([]);
  const form = useForm<CreateRentalOrderFormValues>({
    resolver: zodResolver(createRentalOrderFormSchema),
    defaultValues: { ...createDefaults(), ...defaultValues },
  });

  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const bookInAdvance = form.watch("bookInAdvance");

  useEffect(() => {
    const next = endDateAfterStart(startDate, endDate);
    if (next) form.setValue("endDate", next, { shouldDirty: true, shouldValidate: true });
  }, [endDate, form, startDate]);
  const customerId = form.watch("customerId");
  const warehouseId = form.watch("warehouseId");
  const formError = form.formState.errors.root?.message;

  // One warehouse: nothing to choose. Several: start with the one used last time.
  useEffect(() => {
    if (warehouseId || warehouseOptions.length === 0) return;
    if (warehouseOptions.length === 1) {
      form.setValue("warehouseId", warehouseOptions[0]!.id, { shouldValidate: true });
      return;
    }
    const last = readLastWarehouse();
    if (last && warehouseOptions.some((option) => option.id === last)) {
      form.setValue("warehouseId", last, { shouldValidate: true });
    }
  }, [warehouseId, warehouseOptions, form]);

  const mergedCustomerOptions = useMemo(
    () => mergeCustomerOptions(customerOptions, extraCustomerOptions),
    [customerOptions, extraCustomerOptions],
  );

  const customerLabel = mergedCustomerOptions.find((o) => o.id === customerId)?.label;
  const warehouseLabel = warehouseOptions.find((o) => o.id === warehouseId)?.label;

  const handleCustomerCreated = (customer: CustomerResponse) => {
    setExtraCustomerOptions((prev) => mergeCustomerOptions(prev, [customerToOption(customer)]));
    form.setValue("customerId", customer.id, { shouldValidate: true, shouldDirty: true });
  };

  const rentalDays = startDate && endDate ? calculateRentalDays(startDate, endDate) : 0;
  const remarks = form.watch("remarks");
  const [notesOpen, setNotesOpen] = useState(Boolean(defaultValues?.remarks));

  // Pressing save again while a save is running must not make a second order.
  const onSubmitRef = useRef(onSubmit);
  useEffect(() => {
    onSubmitRef.current = onSubmit;
  }, [onSubmit]);
  const [saveOnce] = useState(() =>
    createSaveOnce((values: CreateRentalOrderFormValues) => {
      rememberWarehouse(values.warehouseId);
      return onSubmitRef.current(values);
    }),
  );

  // Ctrl+Enter (⌘Enter on a Mac) saves from anywhere in the form.
  const formId = useId();
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isSaveShortcut(event)) {
        const element = document.getElementById(formId);
        if (element instanceof HTMLFormElement) {
          event.preventDefault();
          element.requestSubmit();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formId]);

  const submitLabel = bookInAdvance ? "Confirm and hold stock" : "Save as draft";

  return (
    <>
      <AppForm
        id={formId}
        form={form}
        onSubmit={saveOnce}
        className={cn(
          "app-grid pb-24 lg:items-start lg:pb-0 [&>*:first-child]:lg:col-span-8 [&>*:last-child]:lg:col-span-4 [&>*]:sm:col-span-6",
        )}
      >
        <div className="space-y-5">
          {formError ? (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          {/* Who and when in one card (UI revamp step 6): it used to be two. */}
          <Card className="border-border shadow-sm">
            <CardContent className="space-y-5 p-4 md:p-6">
              <StepCardHeading
                step={1}
                title="Who and when"
                description="Pick the customer and warehouse, then the rental dates."
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <ComboboxField
                    control={form.control}
                    name="customerId"
                    label="Customer"
                    placeholder="Pick a customer"
                    searchPlaceholder="Search by name, code, or phone..."
                    emptyMessage="No matching customers."
                    options={mergedCustomerOptions.map((option) => ({
                      value: option.id,
                      label: option.label,
                      keywords: option.keywords,
                    }))}
                  />
                  {canCreateCustomer ? (
                    <button
                      type="button"
                      onClick={() => setCreateCustomerOpen(true)}
                      className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      New customer
                    </button>
                  ) : null}
                </div>
                <SelectField
                  control={form.control}
                  name="warehouseId"
                  label="Warehouse"
                  placeholder="Pick a warehouse"
                  className="[&_[data-slot=select-trigger]]:w-full"
                  options={warehouseOptions.map((option) => ({
                    value: option.id,
                    label: option.label,
                  }))}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <DatePickerField control={form.control} name="startDate" label="From" />
                <DatePickerField control={form.control} name="endDate" label="To" minDate={startDate} />
                <div className="space-y-2 sm:col-span-2 xl:col-span-1">
                  <p id={`${formId}-length`} className="text-sm font-medium leading-none">
                    Length
                  </p>
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-labelledby={`${formId}-length`}
                  >
                    {LENGTH_CHOICES.map((choice) => {
                      const active = rentalDays === choice.days;
                      return (
                        <button
                          key={choice.days}
                          type="button"
                          aria-pressed={active}
                          disabled={!startDate}
                          onClick={() =>
                            form.setValue("endDate", addDaysIso(startDate, choice.days), {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                          className={cn(
                            "h-8 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-card text-foreground hover:bg-muted",
                          )}
                        >
                          {choice.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <FormField
                control={form.control}
                name="bookInAdvance"
                controlId="bookInAdvance"
                render={(field, a11y) => (
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-3 transition-colors md:gap-4 md:p-4",
                      field.value
                        ? "border-primary/30 bg-primary/5"
                        : "border-border bg-muted/40",
                    )}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-sm ring-1 ring-border">
                      <PackageCheckIcon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <Label htmlFor={a11y.id} className="text-sm font-semibold">
                        Confirm and hold stock
                      </Label>
                      <p id={`${formId}-hold-hint`} className="text-xs text-muted-foreground">
                        Turn on when the customer has agreed: the order is confirmed and the items
                        you have are kept aside for it. Anything short can be hired from a supplier
                        on the order page. Leave off to save a draft.
                      </p>
                    </div>
                    <Switch
                      id={a11y.id}
                      aria-label="Confirm and hold stock"
                      aria-describedby={`${formId}-hold-hint`}
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardContent className="space-y-5 p-4 md:p-6">
              <StepCardHeading
                step={2}
                title="Items"
                description="Search and add items, then set the quantity and rate."
              />
              <RentalOrderLineItemsField
                productOptions={productOptions}
                startDate={startDate}
                endDate={endDate}
                boxed
              />
            </CardContent>
          </Card>

          {notesOpen || remarks ? (
            <Card className="border-border shadow-sm">
              <CardContent className="p-4 md:p-6">
                <TextAreaField
                  control={form.control}
                  name="remarks"
                  label="Notes"
                  placeholder="Delivery notes, event details, special instructions…"
                  rows={3}
                />
              </CardContent>
            </Card>
          ) : (
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<StickyNoteIcon className="size-4" aria-hidden="true" />}
              onClick={() => setNotesOpen(true)}
            >
              Add a note
            </AppButton>
          )}
        </div>

        <aside className="lg:sticky lg:top-4">
          <RentalOrderFormSummary
            mode="create"
            isSubmitting={isSubmitting}
            submitLabel={submitLabel}
            holdStock={Boolean(bookInAdvance)}
            onCancel={onCancel}
            customerLabel={customerLabel}
            warehouseLabel={warehouseLabel}
          />
        </aside>
      </AppForm>

      <CreateCustomerDialog
        open={createCustomerOpen}
        onOpenChange={setCreateCustomerOpen}
        onCreated={handleCustomerCreated}
      />
    </>
  );
}

function EditRentalOrderForm({
  orderNumber,
  excludeRentalOrderId,
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: EditRentalOrderFormProps) {
  const { customerOptions, warehouseOptions, productOptions } = useRentalOrderFilterOptions();
  const { canCreate: canCreateCustomer } = useCustomerPermissions();
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [extraCustomerOptions, setExtraCustomerOptions] = useState<CustomerOption[]>([]);
  const form = useForm<UpdateRentalOrderFormValues>({
    resolver: zodResolver(updateRentalOrderFormSchema),
    defaultValues,
  });

  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const customerId = form.watch("customerId");
  const warehouseId = form.watch("warehouseId");

  useEffect(() => {
    const next = endDateAfterStart(startDate, endDate);
    if (next) form.setValue("endDate", next, { shouldDirty: true, shouldValidate: true });
  }, [endDate, form, startDate]);

  const mergedCustomerOptions = useMemo(
    () => mergeCustomerOptions(customerOptions, extraCustomerOptions),
    [customerOptions, extraCustomerOptions],
  );

  const customerLabel = mergedCustomerOptions.find((o) => o.id === customerId)?.label;
  const warehouseLabel = warehouseOptions.find((o) => o.id === warehouseId)?.label;

  const handleCustomerCreated = (customer: CustomerResponse) => {
    setExtraCustomerOptions((prev) => mergeCustomerOptions(prev, [customerToOption(customer)]));
    form.setValue("customerId", customer.id, { shouldValidate: true, shouldDirty: true });
  };

  return (
    <>
      <AppForm
        form={form}
        onSubmit={onSubmit}
        className={cn(
          "app-grid pb-24 lg:items-start lg:pb-0 [&>*:first-child]:lg:col-span-8 [&>*:last-child]:lg:col-span-4 [&>*]:sm:col-span-6",
        )}
      >
        <div className="space-y-5">
          <Card className="border-border">
            <CardContent className="p-4 md:p-5">
            <SectionHeading
              step={1}
              title="Customer & warehouse"
              description={`Editing draft ${orderNumber}. Order number cannot change.`}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1 rounded-md border border-border bg-muted/20 px-3 py-2">
                <p className="text-[length:var(--text-caption)] font-medium text-muted-foreground">
                  Order number
                </p>
                <p className="text-sm font-medium">{orderNumber}</p>
              </div>
              <div className="space-y-2">
                <ComboboxField
                  control={form.control}
                  name="customerId"
                  label="Customer"
                  placeholder="Select customer"
                  searchPlaceholder="Search by name, code, or phone..."
                  emptyMessage="No matching customers."
                  options={mergedCustomerOptions.map((option) => ({
                    value: option.id,
                    label: option.label,
                    keywords: option.keywords,
                  }))}
                />
                {canCreateCustomer ? (
                  <AppButton
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<PlusIcon className="size-4" aria-hidden="true" />}
                    onClick={() => setCreateCustomerOpen(true)}
                  >
                    New customer
                  </AppButton>
                ) : null}
              </div>
              <SelectField
                control={form.control}
                name="warehouseId"
                label="Warehouse"
                placeholder="Select warehouse"
                options={warehouseOptions.map((option) => ({
                  value: option.id,
                  label: option.label,
                }))}
              />
            </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 md:p-5">
            <SectionHeading
              step={2}
              title="Rental period"
              description="Update the rental start and end dates."
            />
            <div className="grid gap-4 md:grid-cols-2">
              <DatePickerField control={form.control} name="startDate" label="Rental start date" />
              <DatePickerField control={form.control} name="endDate" label="Rental end date" minDate={startDate} />
            </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 md:p-5">
            <SectionHeading
              step={3}
              title="Items"
              description="Adjust products, quantities, and rates."
            />
            <RentalOrderLineItemsField
              productOptions={productOptions}
              startDate={startDate}
              endDate={endDate}
              excludeRentalOrderId={excludeRentalOrderId}
            />
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardContent className="p-4 md:p-5">
            <SectionHeading
              step={4}
              title="Review"
              description="Confirm remarks and save draft changes."
            />
            <TextAreaField
              control={form.control}
              name="remarks"
              label="Remarks"
              placeholder="Delivery notes, event details, special instructions…"
            />
            </CardContent>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-4">
          <RentalOrderFormSummary
            mode="edit"
            orderNumber={orderNumber}
            isSubmitting={isSubmitting}
            submitLabel="Save changes"
            onCancel={onCancel}
            customerLabel={customerLabel}
            warehouseLabel={warehouseLabel}
          />
        </aside>
      </AppForm>

      <CreateCustomerDialog
        open={createCustomerOpen}
        onOpenChange={setCreateCustomerOpen}
        onCreated={handleCustomerCreated}
      />
    </>
  );
}
