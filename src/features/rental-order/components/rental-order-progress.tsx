"use client";

import {
  BanIcon,
  CheckIcon,
  ClipboardCheckIcon,
  PackageCheckIcon,
  ReceiptTextIcon,
  SparklesIcon,
  TruckIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";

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

  const steps = orderProgressSteps(status, invoiceStatus);
  const current = currentProgressIndex(status, invoiceStatus);
  const allDone = current >= steps.length;
  const caption = currentStepCaption(status, invoiceStatus);
  // How far the green line reaches: to the step being worked on, or the end.
  const filled = Math.min(current, steps.length - 1) / (steps.length - 1);

  return (
    <div className={cn("relative", className)}>
      {/*
        One track behind the badges, from the first badge to the last. Its
        green part grows to the step being worked on; the next stretch shows
        a gentle moving shine while work is under way.
      */}
      <div aria-hidden="true" className="absolute inset-x-[10%] top-5 h-1 rounded-full bg-border sm:top-6">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            allDone ? "bg-success" : "bg-gradient-to-r from-success to-success/80",
          )}
          style={{ width: `${filled * 100}%` }}
        />
        {!allDone && current < steps.length - 1 ? (
          <div
            className="rc-progress-flow absolute inset-y-0 rounded-full"
            style={{ left: `${filled * 100}%`, width: `${100 / (steps.length - 1)}%` }}
          />
        ) : null}
      </div>

      <ol aria-label="Order progress" className="relative grid grid-cols-5 gap-1">
        {steps.map((step) => {
          const Icon = STEP_ICONS[step.label as (typeof STEP_LABELS)[number]];
          const isLate = late && step.state === "current";
          return (
            <li
              key={step.label}
              aria-current={step.state === "current" ? "step" : undefined}
              className="flex min-w-0 flex-col items-center gap-1.5 text-center"
            >
              <span aria-hidden="true" className="relative flex size-10 items-center justify-center sm:size-12">
                {step.state === "current" ? (
                  <span
                    className={cn(
                      "rc-progress-halo absolute inset-0 rounded-full",
                      isLate ? "bg-warning/30" : "bg-primary/25",
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full border-2 transition-colors sm:size-12",
                    step.state === "done" && "border-success bg-success text-success-foreground",
                    step.state === "current" &&
                      (isLate
                        ? "border-warning bg-warning-muted text-warning-foreground"
                        : "border-primary bg-background text-primary shadow-md shadow-primary/20"),
                    step.state === "upcoming" && "border-border bg-muted/40 text-muted-foreground",
                    allDone && step.label === "Paid" && "rc-progress-pop",
                  )}
                >
                  <Icon className="size-[18px] sm:size-5" strokeWidth={2.2} />
                  {step.state === "done" ? (
                    <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-background ring-2 ring-success sm:size-[18px]">
                      <CheckIcon className="size-2.5 text-success sm:size-3" strokeWidth={3.5} />
                    </span>
                  ) : null}
                </span>
                {allDone && step.label === "Paid" ? (
                  <SparklesIcon className="rc-progress-sparkle absolute -top-1.5 -right-2 size-4 text-warning" />
                ) : null}
              </span>
              <span
                className={cn(
                  "w-full truncate text-xs sm:text-sm",
                  step.state === "current" ? "font-semibold text-foreground" : "font-medium",
                  step.state === "done" && "text-foreground",
                  step.state === "upcoming" && "text-muted-foreground",
                )}
              >
                {step.label}
                {step.state === "done" ? <span className="sr-only"> (done)</span> : null}
                {step.state === "current" ? <span className="sr-only"> (in progress)</span> : null}
              </span>
              {step.state === "current" && caption ? (
                <span
                  className={cn(
                    "hidden max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-block",
                    isLate ? "bg-warning-muted text-warning-foreground" : "bg-primary/10 text-primary",
                  )}
                >
                  {isLate ? "Late" : caption}
                </span>
              ) : null}
              {allDone && step.label === "Paid" ? (
                <span className="hidden rounded-full bg-success-muted px-2 py-0.5 text-[11px] font-medium text-success sm:inline-block">
                  All done
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
