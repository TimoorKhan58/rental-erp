"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PrinterIcon } from "lucide-react";
import { AppModal } from "@/components/design-system/modal";
import { AppButton } from "@/components/design-system/button";
import { cn } from "@/lib/utils";
import { RentalInvoicePrintBill } from "../components/rental-invoice-print-bill";
import { RentalInvoiceReceipt } from "../components/rental-invoice-receipt";
import type { RentalInvoiceResponse } from "../types";

type CustomerBillInfo = {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  customerCode?: string | null;
};

type RentalInvoicePrintPreviewDialogProps = {
  invoice: RentalInvoiceResponse | null;
  customer?: CustomerBillInfo | null;
  orderNumber?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type PaperFormat = "a4" | "receipt";

const FORMATS: Array<{ value: PaperFormat; label: string; hint: string }> = [
  { value: "a4", label: "A4 invoice", hint: "Full page, for printing or sending as PDF." },
  { value: "receipt", label: "Receipt (80 mm)", hint: "Narrow slip for a receipt printer." },
];

const FORMAT_KEY = "rentcore-invoice-print-format";

/** The last paper used on this device; A4 unless the receipt was chosen. */
function savedFormat(): PaperFormat {
  try {
    if (typeof window === "undefined") return "a4";
    return window.localStorage.getItem(FORMAT_KEY) === "receipt" ? "receipt" : "a4";
  } catch {
    return "a4";
  }
}

export function RentalInvoicePrintPreviewDialog({
  invoice,
  customer,
  orderNumber,
  open,
  onOpenChange,
}: RentalInvoicePrintPreviewDialogProps) {
  const [format, setFormat] = useState<PaperFormat>(savedFormat);
  // A receipt roll has no fixed page length: the page is as long as the slip.
  const screenCopy = useRef<HTMLDivElement>(null);
  const [receiptMm, setReceiptMm] = useState(200);
  useLayoutEffect(() => {
    const slip = screenCopy.current?.querySelector<HTMLElement>("[data-testid='invoice-receipt']");
    if (!open || format !== "receipt" || !slip) return;
    const measure = () => setReceiptMm(Math.ceil((slip.offsetHeight * 25.4) / 96) + 10);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slip);
    return () => observer.disconnect();
  }, [open, format, invoice]);

  if (!invoice) {
    return null;
  }

  const choose = (value: PaperFormat) => {
    setFormat(value);
    try {
      window.localStorage.setItem(FORMAT_KEY, value);
    } catch {
      // Remembering is only a convenience.
    }
  };

  const document_ = (documentId?: string) =>
    format === "receipt" ? (
      <RentalInvoiceReceipt
        documentId={documentId ? "rental-invoice-receipt-screen" : undefined}
        invoice={invoice}
        customer={customer}
        orderNumber={orderNumber}
      />
    ) : (
      <RentalInvoicePrintBill
        documentId={documentId}
        invoice={invoice}
        customer={customer}
        orderNumber={orderNumber}
      />
    );

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title="Print preview"
      description="Choose the paper, check the invoice, then print or save it as PDF."
      size="full"
      className="flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:p-0 print:ring-0"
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
      <div className="border-b border-border px-4 py-3 sm:px-6 print:hidden">
        <div role="radiogroup" aria-label="Paper" className="flex flex-wrap gap-2">
          {FORMATS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={format === option.value}
              onClick={() => choose(option.value)}
              className={cn(
                "rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                format === option.value
                  ? "border-primary bg-primary/8 font-medium text-foreground"
                  : "border-border text-muted-foreground hover:bg-muted/50",
              )}
            >
              {option.label}
              <span className="block text-xs font-normal text-muted-foreground">{option.hint}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 px-4 py-5 sm:px-6">
        <div
          ref={screenCopy}
          className={cn(
            "mx-auto rounded-xl border border-border/60 bg-white shadow-soft",
            format === "receipt" ? "w-fit p-4" : "max-w-4xl p-8",
          )}
        >
          {document_("rental-invoice-print-bill-screen")}
        </div>
      </div>
      {/* The copy that is actually printed: alone at the top of the page. */}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="rc-print-root" data-testid="print-root" data-format={format}>
              {format === "receipt" ? (
                // Later than the app's A4 rule, so this page size wins.
                <style>{`@page { size: 80mm ${receiptMm}mm; margin: 4mm; }`}</style>
              ) : null}
              {document_()}
            </div>,
            document.body,
          )
        : null}
    </AppModal>
  );
}
