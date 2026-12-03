"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { useSaveOnce } from "@/hooks/use-save-once";
import { useFinishReturn } from "../hooks/use-finish-return";
import { createReturn } from "../services/return.service";
import { ReturnForm } from "../forms";
import { toCreateReturnPayload } from "../mappers";
import type { CreateReturnFormValues } from "../schemas";

export function ReturnCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Once every step is done, the order page shows what comes next.
  const doneGoTo = useRef<string | null>(null);
  const saveOnce = useSaveOnce((id) => router.push(doneGoTo.current ?? ROUTES.returnDetail(id)));
  const rentalOrderId = searchParams.get("rentalOrderId") ?? undefined;
  const dispatchId = searchParams.get("dispatchId") ?? undefined;

  const finishReturn = useFinishReturn();
  const [finishing, setFinishing] = useState(false);

  // Save, mark received and (when everything came back fine) check and
  // finish it, in one go (quick flows); one message at the end.
  const handleSubmit = async (values: CreateReturnFormValues) => {
    setFinishing(true);
    try {
      await saveOnce(async (id) => {
        const saved = await createReturn({ ...toCreateReturnPayload(values), id });
        if (await finishReturn(saved, { allGood: values.allGood ?? false })) {
          doneGoTo.current = ROUTES.rentalOrderDetail(values.rentalOrderId);
        }
        return saved;
      });
    } catch (error) {
      setFinishing(false);
      toast.error(error instanceof Error ? error.message : "The return could not be saved.");
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="New return"
        description="Choose the order and how many of each item came back. If everything is fine, one save finishes the return and puts the stock back."
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Returns", href: ROUTES.returns },
          { label: "New return" },
        ]}
      />

      <ReturnForm
        mode="create"
        defaultValues={
          rentalOrderId || dispatchId
            ? {
                rentalOrderId: rentalOrderId ?? "",
                dispatchId: dispatchId ?? "",
              }
            : undefined
        }
        onSubmit={handleSubmit}
        onCancel={() => router.push(ROUTES.returns)}
        isSubmitting={finishing}
      />
    </PageContainer>
  );
}
