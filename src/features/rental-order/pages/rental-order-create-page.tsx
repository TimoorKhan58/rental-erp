"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { newUuid } from "@/lib/utils/new-uuid";
import { useCreateRentalOrder, useRentalOrderPermissions } from "../hooks";
import { useConfirmAndHold } from "../hooks/use-confirm-and-hold";
import { RentalOrderForm } from "../forms";
import { toCreateRentalOrderPayload } from "../mappers";
import type { CreateRentalOrderFormValues } from "../schemas";

/** The order an earlier try already saved, from the server's refusal. */
function getSavedOrderId(error: unknown): string | null {
  const details = (error as { details?: { savedOrderId?: unknown } } | null)?.details;
  return typeof details?.savedOrderId === "string" ? details.savedOrderId : null;
}

export function RentalOrderCreatePage() {
  const router = useRouter();
  // "New order" on a customer page starts with that customer (R4).
  const customerId = useSearchParams().get("customerId") ?? undefined;
  const createMutation = useCreateRentalOrder();
  const confirmAndHold = useConfirmAndHold();
  const { canConfirm, canReserve } = useRentalOrderPermissions();
  const [finishing, setFinishing] = useState(false);

  const orderId = useRef<string | null>(null);

  const handleSubmit = async (values: CreateRentalOrderFormValues) => {
    // One id for every try of this save. If the reply to the first try is lost,
    // the server recognises the next one instead of making a second order.
    orderId.current ??= newUuid();

    let order;
    try {
      order = await createMutation.mutateAsync({
        ...toCreateRentalOrderPayload(values),
        id: orderId.current,
      });
    } catch (error) {
      // Saved by an earlier try, and changed since: its message is already
      // shown, so open that order, where the changes can be made.
      const savedOrderId = getSavedOrderId(error);
      if (savedOrderId === null) throw error;
      router.push(ROUTES.rentalOrderDetail(savedOrderId));
      return;
    }

    // Confirm and keep the stock aside in the same save (quick flows). It
    // never sends the person back to the form: the order is already saved.
    if (values.bookInAdvance && canConfirm) {
      setFinishing(true);
      await confirmAndHold(order, { hold: canReserve });
    }

    router.push(ROUTES.rentalOrderDetail(order.id));
  };

  const isSubmitting = createMutation.isPending || finishing;

  return (
    <PageContainer>
      <PageHeader
        title="New order"
        description="Pick the customer, the dates and the items. The total updates as you go."
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Orders", href: ROUTES.rentalOrders },
          { label: "New order" },
        ]}
      />

      <RentalOrderForm
        mode="create"
        defaultValues={customerId ? { customerId } : undefined}
        onSubmit={handleSubmit}
        onCancel={() => router.push(ROUTES.rentalOrders)}
        isSubmitting={isSubmitting}
      />
    </PageContainer>
  );
}
