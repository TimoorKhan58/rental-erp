"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query";
import { formatCurrency } from "@/lib/utils";
import { calendarDayToIso } from "@/lib/utils/local-date";
import { createPayment, postPayment } from "@/features/payment/services/payment.service";
import type { PaymentMethod } from "@/features/payment/types";
import { getRentalInvoice, issueRentalInvoice } from "../services/rental-invoice.service";
import type { RentalInvoiceResponse } from "../types";

function reason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "it did not finish";
}

export type BillNowChoice = {
  issue: boolean;
  pay: "NONE" | "FULL" | "PART";
  method: PaymentMethod;
  /** Used for "PART"; "FULL" takes the balance after sending. */
  amount: number;
  /** Same id on every try, so a payment is never recorded twice. */
  paymentId: string;
  /** Whether this person may post payments; otherwise it waits for someone who can. */
  canPost: boolean;
};

/** How much to record: the whole balance, the part typed in (never more), or nothing. */
export function paymentToRecord(choice: Pick<BillNowChoice, "pay" | "amount">, balance: number): number {
  if (choice.pay === "NONE" || balance <= 0) return 0;
  if (choice.pay === "FULL") return balance;
  return Math.min(Math.max(0, choice.amount), balance);
}

/**
 * Sends a just-made invoice and records the payment taken, as one step
 * (quick flows). It never throws: the invoice is already saved, so it says
 * what is left. A step already done (by an earlier try) is skipped.
 */
export function useBillNow() {
  const queryClient = useQueryClient();

  return async (invoice: RentalInvoiceResponse, choice: BillNowChoice): Promise<void> => {
    try {
      let current = await getRentalInvoice(invoice.id);
      if (!choice.issue) {
        toast.success(`${invoice.invoiceNumber} is saved as a draft. Send it when it is ready.`);
      } else {
        if (current.status === "DRAFT") {
          current = await issueRentalInvoice(current.id);
        }
        const amount = paymentToRecord(choice, current.balance);
        if (amount > 0) {
          const payment = await createPayment({
            id: choice.paymentId,
            rentalInvoiceId: current.id,
            customerId: current.customerId,
            paymentDate: calendarDayToIso(new Date()),
            paymentMethod: choice.method,
            amount,
          });
          // A payment counts against the invoice once it is posted.
          if (!choice.canPost) {
            toast.success(
              `${invoice.invoiceNumber} is sent. The payment of ${formatCurrency(amount)} is recorded and waits to be posted by someone allowed to.`,
            );
          } else {
            if (payment.status === "PENDING") {
              await postPayment(payment.id);
            }
            toast.success(
              amount >= current.balance
                ? `${invoice.invoiceNumber} is sent and paid in full (${formatCurrency(amount)}).`
                : `${invoice.invoiceNumber} is sent. ${formatCurrency(amount)} paid; ${formatCurrency(current.balance - amount)} still to pay.`,
            );
          }
        } else {
          toast.success(`${invoice.invoiceNumber} is sent to the customer.`);
        }
      }
    } catch (error) {
      toast.warning(
        `${invoice.invoiceNumber} is saved, but ${choice.pay === "NONE" ? "sending it" : "sending it or recording the payment"} did not finish (${reason(error)}). Carry on from here.`,
        { duration: 10_000 },
      );
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
    ]);
  };
}
