import type { NextStep as SharedNextStep } from "@/components/shared";
import { formatCurrency, formatDate, pluralWord } from "@/lib/utils";
import { localDateInputValue } from "@/lib/utils/local-date";

import type { ProcurementResponse, PurchaseOrderStatus } from "../types";

export type PurchaseStepState = "done" | "current" | "upcoming";

export const PURCHASE_STEP_LABELS = ["Ordered", "Approved", "Received", "Paid"] as const;
export type PurchaseStepLabel = (typeof PURCHASE_STEP_LABELS)[number];

type PurchaseFacts = Pick<ProcurementResponse, "status" | "items" | "balance" | "paidAmount" | "expectedDate" | "orderTotal">;

/** Items arrived out of items ordered, across every line. */
export function receivedCount(items: PurchaseFacts["items"]): { received: number; ordered: number } {
  return items.reduce(
    (sum, item) => ({ received: sum.received + item.receivedQuantity, ordered: sum.ordered + item.quantity }),
    { received: 0, ordered: 0 },
  );
}

/**
 * The step being worked on: 1 waiting for approval, 2 waiting for goods,
 * 3 waiting to pay the supplier, 4 when every step is done. "Ordered" is done
 * as soon as the purchase is written down.
 */
export function currentPurchaseStep(po: Pick<PurchaseFacts, "status" | "balance">): number {
  switch (po.status) {
    case "DRAFT":
      return 1;
    case "APPROVED":
    case "PARTIALLY_RECEIVED":
      return 2;
    case "RECEIVED":
      return po.balance > 0 ? 3 : 4;
    default:
      return 0;
  }
}

export function purchaseProgressSteps(
  po: Pick<PurchaseFacts, "status" | "balance">,
): Array<{ label: PurchaseStepLabel; state: PurchaseStepState }> {
  const current = currentPurchaseStep(po);
  return PURCHASE_STEP_LABELS.map((label, index) => ({
    label,
    state: index < current ? "done" : index === current ? "current" : "upcoming",
  }));
}

/** Days past the expected delivery while goods are still to come (0 when not late). */
export function deliveryDaysLate(
  po: Pick<PurchaseFacts, "status" | "expectedDate">,
  today: string = localDateInputValue(),
): number {
  if (!po.expectedDate || (po.status !== "APPROVED" && po.status !== "PARTIALLY_RECEIVED")) return 0;
  const days = Math.round((Date.parse(today) - Date.parse(po.expectedDate.slice(0, 10))) / 86_400_000);
  return Math.max(0, days);
}

/** A short note under the step being worked on. */
export function purchaseStepCaption(po: PurchaseFacts): string {
  const { received, ordered } = receivedCount(po.items);
  switch (po.status) {
    case "DRAFT":
      return "Waiting for approval";
    case "APPROVED":
      return "Waiting for goods";
    case "PARTIALLY_RECEIVED":
      return `${received.toLocaleString()} of ${ordered.toLocaleString()} arrived`;
    case "RECEIVED":
      return po.paidAmount > 0 ? "Part paid" : "To pay";
    default:
      return "";
  }
}

export type PurchaseNextStep = SharedNextStep<"approve" | "receive" | "pay">;

/** The one thing to do next on a purchase, in plain words. */
export function getPurchaseNextStep(po: PurchaseFacts, today: string = localDateInputValue()): PurchaseNextStep {
  const { received, ordered } = receivedCount(po.items);
  const late = deliveryDaysLate(po, today);
  switch (po.status as PurchaseOrderStatus) {
    case "DRAFT":
      return {
        title: "Approve the order",
        text: "Check the items and prices, then approve it so the supplier can deliver.",
        tone: "normal",
        action: { kind: "approve", label: "Approve order" },
      };
    case "APPROVED":
    case "PARTIALLY_RECEIVED": {
      const partly = po.status === "PARTIALLY_RECEIVED";
      if (late > 0) {
        return {
          title: `Delivery is late by ${late} ${pluralWord(late, "day")}`,
          text: `It was expected on ${formatDate(po.expectedDate!)}. Call the supplier, then receive the goods when they arrive.`,
          tone: "urgent",
          action: { kind: "receive", label: partly ? "Receive the rest" : "Receive goods" },
        };
      }
      return partly
        ? {
            title: "Receive the rest",
            text: `${received.toLocaleString()} of ${ordered.toLocaleString()} items have arrived. Count in the rest when they come.`,
            tone: "normal",
            action: { kind: "receive", label: "Receive the rest" },
          }
        : {
            title: "Receive the goods",
            text: "When the delivery arrives, count it in. Your stock goes up straight away.",
            tone: "normal",
            action: { kind: "receive", label: "Receive goods" },
          };
    }
    case "RECEIVED":
      return po.balance > 0
        ? {
            title: "Pay the supplier",
            text: `Everything has arrived. ${formatCurrency(po.balance)} is still owed.`,
            tone: "normal",
            action: { kind: "pay", label: "Record payment" },
          }
        : {
            title: "All done",
            text: "Everything has arrived and the supplier is paid in full.",
            tone: "done",
          };
    case "CANCELLED":
    default:
      return { title: "Nothing more to do", text: "This purchase was cancelled.", tone: "done" };
  }
}
