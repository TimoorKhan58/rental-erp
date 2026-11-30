"use client";

import { useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { newUuid } from "@/lib/utils/new-uuid";
import {
  useConfirmRentalOrder,
  useCreateRentalOrder,
  useRentalOrderPermissions,
} from "../hooks";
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
  const confirmMutation = useConfirmRentalOrder();
  const { canConfirm } = useRentalOrderPermissions();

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

    if (values.bookInAdvance && canConfirm) {
      try {
        await confirmMutation.mutateAsync(order.id);
      } catch {
        // The order is already saved, so never go back to the form: saving
        // again there made a second order. Its own page has Confirm order.
        toast.warning(
          `Order ${order.orderNumber} is saved, but confirming it did not finish. Check it here and confirm it if needed.`,
          { duration: 10_000 },
        );
      }
    }

    router.push(ROUTES.rentalOrderDetail(order.id));
  };

  const isSubmitting = createMutation.isPending || confirmMutation.isPending;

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
