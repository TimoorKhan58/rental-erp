"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { useSaveOnce } from "@/hooks/use-save-once";
import { useCreateReturn } from "../hooks";
import { ReturnForm } from "../forms";
import { toCreateReturnPayload } from "../mappers";
import type { CreateReturnFormValues } from "../schemas";

export function ReturnCreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createMutation = useCreateReturn();
  const saveOnce = useSaveOnce((id) => router.push(ROUTES.returnDetail(id)));
  const rentalOrderId = searchParams.get("rentalOrderId") ?? undefined;
  const dispatchId = searchParams.get("dispatchId") ?? undefined;

  const handleSubmit = async (values: CreateReturnFormValues) => {
    await saveOnce((id) => createMutation.mutateAsync({ ...toCreateReturnPayload(values), id }));
  };

  return (
    <PageContainer>
      <PageHeader
        title="New return"
        description="Choose the order and how many of each item came back. Stock is updated when the return is finished."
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
        isSubmitting={createMutation.isPending}
      />
    </PageContainer>
  );
}
