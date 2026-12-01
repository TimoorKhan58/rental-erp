"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BanknoteIcon } from "lucide-react";

import { AppButton } from "@/components/design-system/button";
import { SectionCard } from "@/components/design-system/card";
import {
  CurrencyField,
  DatePickerField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/design-system/form";
import { AppModal } from "@/components/design-system/modal";
import { AppForm } from "@/components/forms";
import { LoadingState } from "@/components/feedback";
import { getSavedId } from "@/lib/api/saved-id";
import { newUuid } from "@/lib/utils/new-uuid";
import { usePaymentPermissions } from "@/features/payment/hooks";
import { METHOD_LABELS } from "@/features/payment/mappers";
import { PAYMENT_METHODS } from "@/features/payment/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { calendarDayToIso } from "@/lib/utils/local-date";

import { useCreateAdvance, useOrderAdvances, useVoidAdvance } from "./hooks";
import type { AdvanceResponse, OrderAdvancesResponse } from "./types";

const advanceFormSchema = z.object({
  amount: z.number().positive("Enter the amount received"),
  advanceDate: z.string().min(1, "Choose the date"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

type AdvanceFormValues = z.infer<typeof advanceFormSchema>;

const methodOptions = PAYMENT_METHODS.map((method) => ({
  value: method,
  label: METHOD_LABELS[method],
}));

type OrderAdvancesViewProps = {
  data: OrderAdvancesResponse | undefined;
  isLoading: boolean;
  canCreate: boolean;
  canVoid: boolean;
  isVoiding?: boolean;
  onTake: () => void;
  onVoid: (advance: AdvanceResponse) => void;
};

/** What the card shows, separate from fetching so it can be tested on its own. */
export function OrderAdvancesView({
  data,
  isLoading,
  canCreate,
  canVoid,
  isVoiding = false,
  onTake,
  onVoid,
}: OrderAdvancesViewProps) {
  const active = (data?.items ?? []).filter((item) => item.status === "ACTIVE");

  return (
    <SectionCard
      title="Advance paid"
      description="Money the customer paid before the rental. It is taken off the bill when the invoice is issued."
      actions={
        canCreate ? (
          <AppButton
            size="sm"
            variant="outline"
            leftIcon={<BanknoteIcon className="size-4" aria-hidden="true" />}
            onClick={onTake}
          >
            Take an advance
          </AppButton>
        ) : null
      }
    >
      {isLoading ? (
        <LoadingState label="Loading advances..." />
      ) : active.length === 0 ? (
        <p className="text-sm text-muted-foreground">No advance taken for this order.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm">
            <span className="font-semibold tabular-nums">
              {formatCurrency(data?.remainingAmount ?? 0)}
            </span>{" "}
            <span className="text-muted-foreground">
              still held for the bill (of {formatCurrency(data?.totalAmount ?? 0)} received)
            </span>
          </p>
          <ul className="divide-y rounded-md border">
            {active.map((advance) => (
              <li
                key={advance.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {advance.advanceNumber} · {formatCurrency(advance.amount)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(advance.advanceDate)} ·{" "}
                    {METHOD_LABELS[advance.paymentMethod as keyof typeof METHOD_LABELS] ??
                      advance.paymentMethod}
                    {advance.appliedAmount > 0
                      ? ` · ${formatCurrency(advance.appliedAmount)} used on the bill`
                      : ""}
                  </p>
                </div>
                {canVoid && advance.appliedAmount === 0 ? (
                  <AppButton
                    size="sm"
                    variant="ghost"
                    disabled={isVoiding}
                    onClick={() => onVoid(advance)}
                  >
                    Cancel
                  </AppButton>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionCard>
  );
}

function TakeAdvanceDialog({
  rentalOrderId,
  open,
  onOpenChange,
}: {
  rentalOrderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const createAdvance = useCreateAdvance(rentalOrderId);
  const form = useForm<AdvanceFormValues>({
    resolver: zodResolver(advanceFormSchema),
    defaultValues: {
      amount: 0,
      advanceDate: calendarDayToIso(new Date()),
      paymentMethod: "CASH",
      referenceNumber: "",
      notes: "",
    },
  });

  // One id for every try of this save, so the server recognises a repeat. Kept
  // when the window is closed after a failed save; a saved advance ends it.
  const advanceId = useRef<string | null>(null);
  // A double click lands before the button can switch itself off.
  const saving = useRef(false);

  const submit = async (values: AdvanceFormValues) => {
    if (saving.current) return;
    saving.current = true;
    advanceId.current ??= newUuid();

    try {
      await createAdvance.mutateAsync({
        id: advanceId.current,
        amount: values.amount,
        advanceDate: values.advanceDate,
        paymentMethod: values.paymentMethod,
        referenceNumber: values.referenceNumber?.trim() || null,
        notes: values.notes?.trim() || null,
      });
    } catch (error) {
      // Saved by an earlier try, and changed since: its message is already
      // shown and the list behind shows that advance.
      if (getSavedId(error) === null) throw error;
    } finally {
      saving.current = false;
    }

    advanceId.current = null;
    form.reset();
    onOpenChange(false);
  };

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title="Take an advance"
      description="Record money the customer paid before the rental. It is not counted as income until the rental is billed."
    >
      <AppForm form={form} onSubmit={submit} className="space-y-4">
        <CurrencyField control={form.control} name="amount" label="Amount received" />
        <DatePickerField control={form.control} name="advanceDate" label="Date received" />
        <SelectField
          control={form.control}
          name="paymentMethod"
          label="Paid by"
          options={methodOptions}
        />
        <TextField
          control={form.control}
          name="referenceNumber"
          label="Reference"
          placeholder="Optional: cheque or transfer number"
        />
        <TextAreaField control={form.control} name="notes" label="Notes" />
        <div className="flex justify-end gap-2 pt-2">
          <AppButton type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            loading={createAdvance.isPending}
          >
            Save advance
          </AppButton>
        </div>
      </AppForm>
    </AppModal>
  );
}

export function OrderAdvancesCard({
  rentalOrderId,
  orderStatus,
}: {
  rentalOrderId: string;
  orderStatus: string;
}) {
  const { canRead, canCreate, canVoid } = usePaymentPermissions();
  const [open, setOpen] = useState(false);
  const query = useOrderAdvances(rentalOrderId, canRead);
  const voidAdvance = useVoidAdvance(rentalOrderId);

  if (!canRead || orderStatus === "CANCELLED") {
    return null;
  }

  const hasAdvance = (query.data?.items ?? []).some((item) => item.status === "ACTIVE");
  // Once the rental is finished and billed there is nothing left to hold, so
  // the card only appears when there is an advance or one can still be taken.
  if (!hasAdvance && !canCreate) {
    return null;
  }

  return (
    <>
      <OrderAdvancesView
        data={query.data}
        isLoading={query.isLoading}
        canCreate={canCreate}
        canVoid={canVoid}
        isVoiding={voidAdvance.isPending}
        onTake={() => setOpen(true)}
        onVoid={(advance) => voidAdvance.mutate(advance.id)}
      />
      <TakeAdvanceDialog rentalOrderId={rentalOrderId} open={open} onOpenChange={setOpen} />
    </>
  );
}
