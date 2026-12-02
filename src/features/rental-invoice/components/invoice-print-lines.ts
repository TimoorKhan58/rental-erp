import type { RentalInvoiceItemResponse, RentalInvoiceResponse, RentalInvoiceStatus } from "../types";
import { LINE_TYPE_LABELS } from "../mappers";

/** One row of a printed invoice or receipt. */
export type PrintLine = {
  id: string;
  description: string;
  /** What kind of charge, shown under the description (empty for plain rental). */
  kind: string;
  quantity: number;
  /** Rental days, or null when the line is not charged per day. */
  days: number | null;
  /** Price per unit (per day for rental lines), or null when it is not charged. */
  rate: number | null;
  /** Null when the line is not charged (missing items still to come back). */
  amount: number | null;
};

function isRentalLine(item: RentalInvoiceItemResponse): boolean {
  return (
    item.lineType === "RENTAL_CHARGE" &&
    Boolean(item.productName || item.numberOfDays != null || item.dailyRate != null)
  );
}

function isMissingLine(item: RentalInvoiceItemResponse): boolean {
  return item.lineType === "MANUAL_CHARGE" && item.missingQuantity > 0;
}

export function toPrintLines(items: RentalInvoiceItemResponse[]): PrintLine[] {
  return [...items]
    // Tax and discount are shown with the totals, not as charges.
    .filter((item) => item.lineType !== "TAX" && item.lineType !== "DISCOUNT")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => {
      const rental = isRentalLine(item);
      const missing = isMissingLine(item);
      const label = LINE_TYPE_LABELS[item.lineType] ?? "";
      // Most descriptions already say what the charge is ("Delivery charges").
      const kind =
        rental || missing || item.description.toLowerCase().includes(label.split(" ")[0]!.toLowerCase())
          ? ""
          : label;
      return {
        id: item.id,
        description: item.description,
        kind: [kind, item.notes?.trim() ?? ""].filter(Boolean).join(" · "),
        quantity: item.quantity,
        days: rental ? item.numberOfDays : null,
        rate: missing ? null : rental ? (item.dailyRate ?? item.unitPrice) : item.unitPrice,
        amount: missing ? null : item.lineTotal,
      };
    });
}

/** The big word on the invoice that says where it stands. */
export function invoiceStamp(
  invoice: Pick<RentalInvoiceResponse, "status" | "paidAmount">,
): { label: string; tone: "paid" | "due" | "void" | "draft" } {
  const labels: Record<RentalInvoiceStatus, { label: string; tone: "paid" | "due" | "void" | "draft" }> = {
    DRAFT: { label: "Draft", tone: "draft" },
    ISSUED: { label: invoice.paidAmount > 0 ? "Part paid" : "Unpaid", tone: "due" },
    PARTIALLY_PAID: { label: "Part paid", tone: "due" },
    PAID: { label: "Paid", tone: "paid" },
    VOID: { label: "Void", tone: "void" },
  };
  return labels[invoice.status];
}
