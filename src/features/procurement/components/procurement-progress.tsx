"use client";

import { BadgeCheckIcon, BanIcon, ClipboardListIcon, PackageCheckIcon, WalletIcon, type LucideIcon } from "lucide-react";

import { StepProgress } from "@/components/shared/step-progress";
import { cn } from "@/lib/utils";

import {
  deliveryDaysLate,
  purchaseProgressSteps,
  purchaseStepCaption,
  type PurchaseStepLabel,
} from "../mappers/procurement-progress.mapper";
import type { ProcurementResponse } from "../types";

const STEP_ICONS: Record<PurchaseStepLabel, LucideIcon> = {
  Ordered: ClipboardListIcon,
  Approved: BadgeCheckIcon,
  Received: PackageCheckIcon,
  Paid: WalletIcon,
};

/** Where a purchase is: Ordered → Approved → Received → Paid. */
export function ProcurementProgress({ procurement, className }: { procurement: ProcurementResponse; className?: string }) {
  if (procurement.status === "CANCELLED") {
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground",
          className,
        )}
      >
        <BanIcon className="size-4 shrink-0" aria-hidden="true" />
        This purchase was cancelled.
      </div>
    );
  }

  return (
    <StepProgress
      ariaLabel="Purchase progress"
      className={className}
      late={deliveryDaysLate(procurement) > 0}
      caption={purchaseStepCaption(procurement)}
      steps={purchaseProgressSteps(procurement).map((step) => ({ ...step, icon: STEP_ICONS[step.label] }))}
    />
  );
}
