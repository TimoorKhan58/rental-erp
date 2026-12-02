"use client";

import { createPortal } from "react-dom";
import { PrinterIcon } from "lucide-react";
import { AppModal } from "@/components/design-system/modal";
import { AppButton } from "@/components/design-system/button";
import { HireInBill } from "../components/hire-in-bill";
import type { ExternalRentalResponse } from "../types";

type HireInBillDialogProps = {
  agreement: ExternalRentalResponse;
  supplier?: { name?: string | null; phone?: string | null; address?: string | null } | null;
  orderNumber?: string | null;
  productLabelById: Map<string, string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function HireInBillDialog({ open, onOpenChange, ...bill }: HireInBillDialogProps) {
  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title="Supplier bill"
      description="What you owe the supplier for this hire-in. Print it or save it as PDF."
      size="full"
      className="flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
      footer={
        <div className="flex w-full items-center justify-end gap-2 print:hidden">
          <AppButton variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </AppButton>
          <AppButton
            leftIcon={<PrinterIcon className="size-4" aria-hidden="true" />}
            onClick={() => window.print()}
          >
            Print
          </AppButton>
        </div>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-4xl rounded-xl border border-border/60 bg-white p-8 shadow-soft">
          <HireInBill {...bill} documentId="hire-in-bill-screen" />
        </div>
      </div>
      {/* The copy that is actually printed: alone at the top of the page. */}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="rc-print-root" data-testid="print-root">
              <HireInBill {...bill} />
            </div>,
            document.body,
          )
        : null}
    </AppModal>
  );
}
