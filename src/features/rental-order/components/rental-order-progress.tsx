"use client";

import {
  BanIcon,
  ClipboardCheckIcon,
  PackageCheckIcon,
  ReceiptTextIcon,
  TruckIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";

import { StepProgress } from "@/components/shared/step-progress";

import { cn } from "@/lib/utils";

import type { RentalOrderStatus } from "../types";

export type ProgressStepState = "done" | "current" | "upcoming";

export type ProgressStep = {
  label: string;
  state: ProgressStepState;
};

/** Invoice statuses as the invoice API returns them. */
export type OrderInvoiceStatus = "DRAFT" | "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";

const STEP_LABELS = ["Booked", "Sent out", "Back", "Invoiced", "Paid"] as const;

/**
 * Where an order is, in five steps a shop owner thinks in (UI redesign):
 * Booked → Sent out → Back → Invoiced → Paid. Returns the index of the
 * step being worked on; 5 means every step is done.
 */
export function currentProgressIndex(
  status: RentalOrderStatus,
  invoiceStatus: OrderInvoiceStatus | null,
): number {
  switch (status) {
    case "DRAFT":
      return 0;
    case "CONFIRMED":
    case "RESERVED":
      return 1;
    case "DISPATCHED":
    case "ON_RENT":
    case "PARTIALLY_RETURNED":
      return 2;
    case "RETURNED":
    case "COMPLETED":
      if (invoiceStatus === "PAID") return 5;
      if (invoiceStatus === "ISSUED" || invoiceStatus === "PARTIALLY_PAID") return 4;
      return 3;
    default:
      return 0;
  }
}

export function orderProgressSteps(
  status: RentalOrderStatus,
  invoiceStatus: OrderInvoiceStatus | null,
): ProgressStep[] {
  const current = currentProgressIndex(status, invoiceStatus);
  return STEP_LABELS.map((label, index) => ({
    label,
    state: index < current ? "done" : index === current ? "current" : "upcoming",
  }));
}

/** A short line under the step being worked on: where things stand right now. */
export function currentStepCaption(
  status: RentalOrderStatus,
  invoiceStatus: OrderInvoiceStatus | null,
): string {
  switch (status) {
    case "DRAFT":
      return "Draft, not confirmed";
    case "CONFIRMED":
      return "Confirmed";
    case "RESERVED":
      return "Stock kept aside";
    case "DISPATCHED":
    case "ON_RENT":
      return "With the customer";
    case "PARTIALLY_RETURNED":
      return "Part is back";
    case "RETURNED":
      return "Checking returns";
    case "COMPLETED":
      if (invoiceStatus === "PARTIALLY_PAID") return "Part paid";
      if (invoiceStatus === "ISSUED") return "Waiting for payment";
      return "Ready to bill";
    default:
      return "";
  }
}

const STEP_ICONS: Record<(typeof STEP_LABELS)[number], LucideIcon> = {
  Booked: ClipboardCheckIcon,
  "Sent out": TruckIcon,
  Back: PackageCheckIcon,
  Invoiced: ReceiptTextIcon,
  Paid: WalletIcon,
};

type RentalOrderProgressProps = {
  status: RentalOrderStatus;
  invoiceStatus: OrderInvoiceStatus | null;
  /** The items were due back and are still out: the current step turns amber. */
  late?: boolean;
  className?: string;
};

export function RentalOrderProgress({ status, invoiceStatus, late = false, className }: RentalOrderProgressProps) {
  if (status === "CANCELLED") {
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground",
          className,
        )}
      >
        <BanIcon className="size-4 shrink-0" aria-hidden="true" />
        This order was cancelled.
      </div>
    );
  }

  return (
    <StepProgress
      ariaLabel="Order progress"
      className={className}
      late={late}
      caption={currentStepCaption(status, invoiceStatus)}
      steps={orderProgressSteps(status, invoiceStatus).map((step) => ({
        ...step,
        icon: STEP_ICONS[step.label as (typeof STEP_LABELS)[number]],
      }))}
    />
  );
}
