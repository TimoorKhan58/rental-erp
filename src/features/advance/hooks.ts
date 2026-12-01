import { useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys, useAppMutation } from "@/lib/query";

import {
  applyAdvancesToInvoice,
  createAdvance,
  getOrderAdvances,
  settleAdvancesOnCancel,
  voidAdvance,
} from "./services";
import type { CreateAdvancePayload } from "./types";

const advanceKeys = {
  forOrder: (rentalOrderId: string) => ["app", "advances", rentalOrderId] as const,
};

export function useOrderAdvances(rentalOrderId: string, enabled = true) {
  return useQuery({
    queryKey: advanceKeys.forOrder(rentalOrderId),
    queryFn: () => getOrderAdvances(rentalOrderId),
    enabled: enabled && Boolean(rentalOrderId),
  });
}

function useRefreshMoney() {
  const queryClient = useQueryClient();
  return async (rentalOrderId?: string) => {
    await Promise.all([
      rentalOrderId
        ? queryClient.invalidateQueries({ queryKey: advanceKeys.forOrder(rentalOrderId) })
        : queryClient.invalidateQueries({ queryKey: ["app", "advances"] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.all }),
    ]);
  };
}

export function useCreateAdvance(rentalOrderId: string) {
  const refresh = useRefreshMoney();
  return useAppMutation({
    mutationFn: (payload: CreateAdvancePayload) => createAdvance(rentalOrderId, payload),
    showSuccessToast: true,
    successMessage: "Advance saved.",
    onSuccess: () => refresh(rentalOrderId),
    // It may be saved even so (the reply can get lost): show what is there.
    onError: () => void refresh(rentalOrderId),
  });
}

export function useVoidAdvance(rentalOrderId: string) {
  const refresh = useRefreshMoney();
  return useAppMutation({
    mutationFn: (id: string) => voidAdvance(id),
    showSuccessToast: true,
    successMessage: "Advance cancelled.",
    onSuccess: () => refresh(rentalOrderId),
  });
}

export function useApplyAdvances() {
  const refresh = useRefreshMoney();
  return useAppMutation({
    mutationFn: (invoiceId: string) => applyAdvancesToInvoice(invoiceId),
    showSuccessToast: true,
    successMessage: "Advance applied to the invoice.",
    onSuccess: () => refresh(),
    // After a lost reply the advance may be used: show what is left of it.
    onError: () => void refresh(),
  });
}

export function useSettleAdvances(rentalOrderId: string) {
  const refresh = useRefreshMoney();
  return useAppMutation({
    mutationFn: (keepAmount: number) => settleAdvancesOnCancel(rentalOrderId, keepAmount),
    onSuccess: () => refresh(rentalOrderId),
  });
}
