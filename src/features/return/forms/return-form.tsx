"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { getDispatches } from "@/features/dispatch/services";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppForm } from "@/components/forms";
import {
  DatePickerField,
  SelectField,
  SwitchField,
  TextAreaField,
} from "@/components/design-system/form";
import { AppButton } from "@/components/design-system/button";
import { SectionCard } from "@/components/design-system/card";
import { useDispatch } from "@/features/dispatch/hooks";
import { useRentalOrder } from "@/features/rental-order/hooks";
import {
  createReturnFormSchema,
  updateReturnFormSchema,
  type CreateReturnFormValues,
  type UpdateReturnFormValues,
} from "../schemas";
import {
  computePriorReturnedByItem,
  computePriorSourceReturnedByItem,
} from "../mappers";
import { useReturnFilterOptions, useReturnsByDispatch } from "../hooks";
import { ReturnLineItemsField } from "./return-line-items-field";
import { calendarDayToIso } from "@/lib/utils/local-date";

type ReturnFormBaseProps = {
  onCancel: () => void;
  isSubmitting?: boolean;
};

type CreateReturnFormProps = ReturnFormBaseProps & {
  mode: "create";
  defaultValues?: Partial<CreateReturnFormValues>;
  onSubmit: (values: CreateReturnFormValues) => void | Promise<void>;
};

type EditReturnFormProps = ReturnFormBaseProps & {
  mode: "edit";
  returnNumber: string;
  rentalOrderId: string;
  dispatchId: string;
  returnId: string;
  defaultValues: UpdateReturnFormValues;
  onSubmit: (values: UpdateReturnFormValues) => void | Promise<void>;
};

export type ReturnFormProps = CreateReturnFormProps | EditReturnFormProps;

const createDefaults: CreateReturnFormValues = {
  returnNumber: "",
  rentalOrderId: "",
  dispatchId: "",
  returnDate: calendarDayToIso(new Date()),
  remarks: "",
  allGood: true,
  items: [{ rentalOrderItemId: "", dispatchItemId: "", quantity: 1, notes: "" }],
};

export function ReturnForm(props: ReturnFormProps) {
  if (props.mode === "create") {
    return <CreateReturnForm {...props} />;
  }

  return <EditReturnForm {...props} />;
}

function CreateReturnForm({
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: CreateReturnFormProps) {
  const { rentalOrderOptions, returnableRentalOrderOptions, productLabelById } =
    useReturnFilterOptions();
  const selectedRentalOrderId = defaultValues?.rentalOrderId;
  // Orders out with customers, however old (QA X5: only the newest 100
  // orders and dispatches were looked at before).
  const eligibleRentalOrderOptions = useMemo(() => {
    const options = [...returnableRentalOrderOptions];
    if (selectedRentalOrderId && !options.some((option) => option.id === selectedRentalOrderId)) {
      const selected = rentalOrderOptions.find((option) => option.id === selectedRentalOrderId);
      if (selected) {
        options.unshift(selected);
      }
    }
    return options;
  }, [returnableRentalOrderOptions, rentalOrderOptions, selectedRentalOrderId]);
  const form = useForm<CreateReturnFormValues>({
    resolver: zodResolver(createReturnFormSchema),
    defaultValues: { ...createDefaults, ...defaultValues },
  });

  const rentalOrderId = form.watch("rentalOrderId");
  const dispatchId = form.watch("dispatchId");
  const allGood = form.watch("allGood");
  const { data: dispatch } = useDispatch(dispatchId);
  const { data: rentalOrder } = useRentalOrder(rentalOrderId);
  const { data: priorReturns } = useReturnsByDispatch(dispatchId);

  const orderDispatches = useQuery({
    queryKey: queryKeys.dispatches.list({ rentalOrderId, status: "COMPLETED", pageSize: 100 }),
    queryFn: () => getDispatches({ rentalOrderId, status: "COMPLETED", pageSize: 100 }),
    enabled: Boolean(rentalOrderId),
  });
  const dispatchOptionsForOrder = useMemo(
    () =>
      (orderDispatches.data?.items ?? []).map((item) => ({
        id: item.id,
        label: item.dispatchNumber,
      })),
    [orderDispatches.data],
  );

  const itemLabelById = useMemo(() => {
    const labels = new Map<string, string>();
    for (const item of rentalOrder?.items ?? []) {
      labels.set(item.id, productLabelById.get(item.productId) ?? "Item");
    }
    return labels;
  }, [rentalOrder?.items, productLabelById]);

  useEffect(() => {
    // Until the order's deliveries are loaded, none of them would look valid.
    if (!rentalOrderId || !orderDispatches.isSuccess) {
      return;
    }

    const currentDispatchId = form.getValues("dispatchId");
    const stillValid = dispatchOptionsForOrder.some((option) => option.id === currentDispatchId);

    if (!stillValid) {
      // Only one delivery went out: that is the one coming back.
      const only = dispatchOptionsForOrder.length === 1 ? dispatchOptionsForOrder[0]!.id : "";
      form.setValue("dispatchId", only, { shouldValidate: Boolean(only) });
    }
  }, [rentalOrderId, orderDispatches.isSuccess, dispatchOptionsForOrder, form]);

  useEffect(() => {
    if (!dispatch || !priorReturns) {
      return;
    }

    const priorReturned = computePriorReturnedByItem(priorReturns.items);
    const priorSource = computePriorSourceReturnedByItem(priorReturns.items);

    const items = dispatch.items
      .filter((item) => item.rentalOrderItemId)
      .map((item) => {
        const rentalOrderItemId = item.rentalOrderItemId!;
        const prior = priorReturned.get(rentalOrderItemId) ?? 0;
        const remaining = item.quantity - prior;
        const dispatchedOwned = item.ownedQuantity ?? item.quantity;
        const dispatchedExternal = item.externalQuantity ?? 0;
        const priorOwned = priorSource.get(rentalOrderItemId)?.owned ?? 0;
        const priorExternal = priorSource.get(rentalOrderItemId)?.external ?? 0;
        const maxOwnedQuantity = Math.max(0, dispatchedOwned - priorOwned);
        const maxExternalQuantity = Math.max(
          0,
          dispatchedExternal - priorExternal,
        );
        const requiresSourceSplit =
          maxOwnedQuantity > 0 && maxExternalQuantity > 0;

        return {
          rentalOrderItemId,
          dispatchItemId: item.id,
          quantity: remaining > 0 ? remaining : 1,
          maxQuantity: remaining > 0 ? remaining : 0,
          ownedQuantity: requiresSourceSplit ? maxOwnedQuantity : null,
          externalQuantity: requiresSourceSplit ? maxExternalQuantity : null,
          maxOwnedQuantity,
          maxExternalQuantity,
          requiresSourceSplit,
          notes: "",
        };
      })
      .filter((item) => (item.maxQuantity ?? 0) > 0);

    if (items.length > 0) {
      form.setValue("items", items);
    }
  }, [dispatch, priorReturns, rentalOrder?.items, form]);

  return (
    <AppForm form={form} onSubmit={onSubmit} className="space-y-6">
      <SectionCard title="Return details">
        <p className="mb-4 text-sm text-muted-foreground">
          Only rental orders with a completed dispatch are listed. Return number is assigned
          automatically on save. Quantities cannot exceed remaining dispatched units.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            control={form.control}
            name="rentalOrderId"
            label="Rental order"
            placeholder="Select rental order"
            options={eligibleRentalOrderOptions.map((option) => ({
              value: option.id,
              label: option.label,
            }))}
          />
          <SelectField
            control={form.control}
            name="dispatchId"
            label="Dispatch"
            placeholder={rentalOrderId ? "Select dispatch" : "Select rental order first"}
            disabled={!rentalOrderId}
            options={dispatchOptionsForOrder.map((option) => ({
              value: option.id,
              label: option.label,
            }))}
          />
          <DatePickerField control={form.control} name="returnDate" label="Return date" />
          <TextAreaField
            control={form.control}
            name="remarks"
            label="Remarks"
            className="md:col-span-2"
          />
          <SwitchField
            control={form.control}
            name="allGood"
            label="Everything came back in good condition"
            description="Checks every item as good and finishes the return in the same save. Turn off if something is damaged or missing: you can then count them on the next screen."
            className="md:col-span-2"
          />
        </div>
      </SectionCard>

      <SectionCard title="Returned items">
        <ReturnLineItemsField itemLabelById={itemLabelById} allowAdd={false} />
      </SectionCard>

      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur max-sm:[&>*]:flex-1 sm:static sm:mx-0 sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <AppButton type="button" variant="outline" onClick={onCancel}>
          Cancel
        </AppButton>
        <AppButton type="submit" loading={isSubmitting}>
          {allGood ? "Receive and finish" : "Receive back"}
        </AppButton>
      </div>
    </AppForm>
  );
}

function EditReturnForm({
  returnNumber,
  rentalOrderId,
  dispatchId,
  returnId,
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: EditReturnFormProps) {
  const { data: rentalOrder } = useRentalOrder(rentalOrderId);
  const { data: dispatch } = useDispatch(dispatchId);
  const { data: priorReturns } = useReturnsByDispatch(dispatchId);
  const form = useForm<UpdateReturnFormValues>({
    resolver: zodResolver(updateReturnFormSchema),
    defaultValues,
  });

  const { rentalOrderItemLabelById } = useReturnFilterOptions();
  const itemLabelById = useMemo(() => {
    const labels = new Map(rentalOrderItemLabelById);

    for (const item of rentalOrder?.items ?? []) {
      if (!labels.has(item.id)) {
        labels.set(item.id, item.productId);
      }
    }

    return labels;
  }, [rentalOrder?.items, rentalOrderItemLabelById]);

  useEffect(() => {
    if (!dispatch || !priorReturns) {
      return;
    }

    const priorReturned = computePriorReturnedByItem(priorReturns.items, returnId);
    const maxByRentalItem = new Map<string, number>();

    for (const dispatchItem of dispatch.items) {
      if (!dispatchItem.rentalOrderItemId) {
        continue;
      }

      const prior = priorReturned.get(dispatchItem.rentalOrderItemId) ?? 0;
      maxByRentalItem.set(dispatchItem.rentalOrderItemId, dispatchItem.quantity - prior);
    }

    const currentItems = form.getValues("items");
    form.setValue(
      "items",
      currentItems.map((item) => ({
        ...item,
        maxQuantity: maxByRentalItem.get(item.rentalOrderItemId),
      })),
    );
  }, [dispatch, priorReturns, returnId, form]);

  return (
    <AppForm form={form} onSubmit={onSubmit} className="space-y-6">
      <SectionCard title="Return details">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Return number
            </p>
            <p className="text-sm font-medium">{returnNumber}</p>
          </div>
          <DatePickerField control={form.control} name="returnDate" label="Return date" />
          <TextAreaField
            control={form.control}
            name="remarks"
            label="Remarks"
            className="md:col-span-2"
          />
        </div>
      </SectionCard>

      <SectionCard title="Returned items">
        <ReturnLineItemsField itemLabelById={itemLabelById} allowAdd={false} />
      </SectionCard>

      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur max-sm:[&>*]:flex-1 sm:static sm:mx-0 sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <AppButton type="button" variant="outline" onClick={onCancel}>
          Cancel
        </AppButton>
        <AppButton type="submit" loading={isSubmitting}>
          Save changes
        </AppButton>
      </div>
    </AppForm>
  );
}
