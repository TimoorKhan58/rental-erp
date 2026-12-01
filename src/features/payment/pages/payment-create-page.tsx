"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { getSavedId } from "@/lib/api/saved-id";
import { newUuid } from "@/lib/utils/new-uuid";
import { useCreatePayment } from "../hooks";
import { PaymentForm } from "../forms";
import { toCreatePaymentPayload } from "../mappers";
import type { CreatePaymentFormValues } from "../schemas";

export function PaymentCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createMutation = useCreatePayment();

  const defaultValues = useMemo<Partial<CreatePaymentFormValues>>(() => {
    const rentalInvoiceId = searchParams.get("rentalInvoiceId") ?? undefined;
    const customerId = searchParams.get("customerId") ?? undefined;

    return {
      ...(customerId ? { customerId } : {}),
      ...(rentalInvoiceId ? { rentalInvoiceId } : {}),
    };
  }, [searchParams]);

  // One id for every try of this save, so the server recognises a repeat.
  const paymentId = useRef<string | null>(null);
  // A double click lands before the button can switch itself off.
  const saving = useRef(false);

  const handleSubmit = async (values: CreatePaymentFormValues) => {
    if (saving.current) return;
    saving.current = true;
    paymentId.current ??= newUuid();

    try {
      const payment = await createMutation.mutateAsync({
        ...toCreatePaymentPayload(values),
        id: paymentId.current,
      });
      router.push(ROUTES.paymentDetail(payment.id));
    } catch (error) {
      // Saved by an earlier try, and changed since: its message is already
      // shown, so open that payment.
      const savedId = getSavedId(error);
      if (savedId === null) {
        saving.current = false;
        throw error;
      }
      router.push(ROUTES.paymentDetail(savedId));
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Receive a payment"
        description="Choose the customer and invoice. The full balance is filled in; change it if they paid part."
        breadcrumbs={[
          { label: "Payments", href: ROUTES.payments },
          { label: "Receive a payment" },
        ]}
      />

      <PaymentForm
        mode="create"
        defaultValues={defaultValues}
        onSubmit={handleSubmit}
        onCancel={() => router.push(ROUTES.payments)}
        isSubmitting={createMutation.isPending}
      />
    </PageContainer>
  );
}
