"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { useSaveOnce } from "@/hooks/use-save-once";
import { useCreateDispatch } from "../hooks";
import { useSendNow } from "../hooks/use-send-now";
import { createDispatch } from "../services/dispatch.service";
import { DispatchForm } from "../forms";
import { toCreateDispatchPayload } from "../mappers";
import type { CreateDispatchFormValues } from "../schemas";

export function DispatchCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createMutation = useCreateDispatch();
  // Once every step is done, the order page shows what comes next.
  const doneGoTo = useRef<string | null>(null);
  const saveOnce = useSaveOnce((id) => router.push(doneGoTo.current ?? ROUTES.dispatchDetail(id)));
  const sendNow = useSendNow();
  const [sending, setSending] = useState(false);
  const rentalOrderId = searchParams.get("rentalOrderId") ?? undefined;

  const handleSubmit = async (values: CreateDispatchFormValues) => {
    if (!values.sendNow) {
      await saveOnce((id) => createMutation.mutateAsync({ ...toCreateDispatchPayload(values), id }));
      return;
    }
    // Save and mark it sent in one go (quick flows); one message at the end.
    setSending(true);
    try {
      await saveOnce(async (id) => {
        const dispatch = await createDispatch({ ...toCreateDispatchPayload(values), id });
        if (await sendNow(dispatch)) {
          doneGoTo.current = ROUTES.rentalOrderDetail(values.rentalOrderId);
        }
        return dispatch;
      });
    } catch (error) {
      setSending(false);
      toast.error(error instanceof Error ? error.message : "The dispatch could not be saved.");
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="New dispatch"
        description="Choose the order and the items that are going out. The customer's address is filled in for you."
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Dispatches", href: ROUTES.dispatches },
          { label: "New dispatch" },
        ]}
      />

      <DispatchForm
        mode="create"
        defaultValues={rentalOrderId ? { rentalOrderId } : undefined}
        onSubmit={handleSubmit}
        onCancel={() => router.push(ROUTES.dispatches)}
        isSubmitting={createMutation.isPending || sending}
      />
    </PageContainer>
  );
}
