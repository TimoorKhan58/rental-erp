"use client";

import { useRef } from "react";
import { AppModal } from "@/components/design-system/modal";
import { getSavedId } from "@/lib/api/saved-id";
import { newUuid } from "@/lib/utils/new-uuid";
import { toCreateCustomerPayload } from "../mappers";
import { useCreateCustomer } from "../hooks";
import { CustomerForm } from "../forms";
import { getCustomer } from "../services";
import type { CreateCustomerFormValues } from "../schemas";
import type { CustomerResponse } from "../types";

type CreateCustomerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (customer: CustomerResponse) => void;
};

export function CreateCustomerDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateCustomerDialogProps) {
  const createMutation = useCreateCustomer();
  // One id for every try of this save, so the server recognises a repeat. Kept
  // when the window is closed after a failed save; a saved customer ends it.
  const customerId = useRef<string | null>(null);
  // A double click lands before the button can switch itself off.
  const saving = useRef(false);

  const handleSubmit = async (values: CreateCustomerFormValues) => {
    if (saving.current) {
      return;
    }
    saving.current = true;
    customerId.current ??= newUuid();

    let customer: CustomerResponse;
    try {
      customer = await createMutation.mutateAsync({
        ...toCreateCustomerPayload(values),
        id: customerId.current,
      });
    } catch (error) {
      // Saved by an earlier try, and changed since: its message is shown, so
      // use that customer.
      const savedId = getSavedId(error);
      if (savedId === null) {
        throw error;
      }
      customer = await getCustomer(savedId);
    } finally {
      saving.current = false;
    }
    customerId.current = null;
    onCreated?.(customer);
    onOpenChange(false);
  };

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title="New customer"
      description="Create a customer and assign them to this rental order."
      size="xl"
      className="max-h-[90vh] overflow-y-auto"
    >
      <CustomerForm
        mode="create"
        layout="dialog"
        onCancel={() => onOpenChange(false)}
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending}
      />
    </AppModal>
  );
}
