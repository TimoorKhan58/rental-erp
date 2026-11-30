"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import {
  useConfirmRentalOrder,
  useCreateRentalOrder,
  useRentalOrderPermissions,
} from "../hooks";
import { RentalOrderForm } from "../forms";
import { toCreateRentalOrderPayload } from "../mappers";
import type { CreateRentalOrderFormValues } from "../schemas";

export function RentalOrderCreatePage() {
  const router = useRouter();
  // "New order" on a customer page starts with that customer (R4).
  const customerId = useSearchParams().get("customerId") ?? undefined;
  const createMutation = useCreateRentalOrder();
  const confirmMutation = useConfirmRentalOrder();
  const { canConfirm } = useRentalOrderPermissions();

  const handleSubmit = async (values: CreateRentalOrderFormValues) => {
    const order = await createMutation.mutateAsync(toCreateRentalOrderPayload(values));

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
