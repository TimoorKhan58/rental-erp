"use client";

import { useState } from "react";

import { AppButton } from "@/components/design-system/button";
import { AppModal, ConfirmModal } from "@/components/design-system/modal";
import {
  AdvanceCancelChoice,
  isCancellationFeeValid,
  parseCancellationFee,
  type AdvanceCancelMode,
} from "@/features/advance/advance-cancel-choice";
import { useOrderAdvances, useSettleAdvances } from "@/features/advance/hooks";
import { usePaymentPermissions } from "@/features/payment/hooks";
import { useCancelRentalOrder } from "../hooks";
import type { RentalOrderResponse } from "../types";

type CancelRentalOrderDialogProps = {
  order: RentalOrderResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled?: () => void;
};

export function CancelRentalOrderDialog({
  order,
  open,
  onOpenChange,
  onCancelled,
}: CancelRentalOrderDialogProps) {
  const cancelMutation = useCancelRentalOrder();
  const settleAdvances = useSettleAdvances(order?.id ?? "");
  const { canRead } = usePaymentPermissions();
  const advances = useOrderAdvances(order?.id ?? "", open && canRead);
  const [mode, setMode] = useState<AdvanceCancelMode>("refund");
  const [fee, setFee] = useState("");

  if (!order) {
    return null;
  }

  const held = advances.data?.remainingAmount ?? 0;
  const busy = cancelMutation.isPending || settleAdvances.isPending;

  const handleConfirm = async () => {
    if (held > 0) {
      // Settle the advance first: the server refuses to cancel an order that still holds one.
      await settleAdvances.mutateAsync(parseCancellationFee(mode, fee, held));
    }
    await cancelMutation.mutateAsync(order.id);
    onOpenChange(false);
    onCancelled?.();
  };

  if (held > 0) {
    return (
      <AppModal
        open={open}
        onOpenChange={onOpenChange}
        title="Cancel rental order"
        description={`Cancel "${order.orderNumber}"? This action cannot be undone.`}
      >
        <AdvanceCancelChoice
          held={held}
          mode={mode}
          onModeChange={setMode}
          fee={fee}
          onFeeChange={setFee}
        />
        <div className="flex justify-end gap-2 pt-2">
          <AppButton type="button" variant="outline" onClick={() => onOpenChange(false)}>
            No, keep it
          </AppButton>
          <AppButton
            type="button"
            variant="destructive"
            loading={busy}
            disabled={!isCancellationFeeValid(mode, fee, held)}
            onClick={() => void handleConfirm()}
          >
            Cancel order
          </AppButton>
        </div>
      </AppModal>
    );
  }

  return (
    <ConfirmModal
      cancelLabel="No, keep it"
      destructive
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel rental order"
      description={`Cancel "${order.orderNumber}"? This action cannot be undone.`}
      confirmLabel="Cancel order"
      onConfirm={() => void handleConfirm()}
      isLoading={busy}
    />
  );
}
