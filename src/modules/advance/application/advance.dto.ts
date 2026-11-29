export interface AdvanceDto {
  id: string;
  advanceNumber: string;
  rentalOrderId: string;
  customerId: string;
  advanceDate: string;
  paymentMethod: string;
  amount: number;
  /** How much of it has been used on invoices. */
  appliedAmount: number;
  /** Paid back, or kept as a cancellation fee, when the order was cancelled. */
  refundedAmount: number;
  keptAmount: number;
  /** What is still held for the customer. */
  remainingAmount: number;
  referenceNumber: string | null;
  notes: string | null;
  status: "ACTIVE" | "VOID";
  createdAt: string;
}

export interface OrderAdvancesDto {
  items: AdvanceDto[];
  /** Totals of the active advances. */
  totalAmount: number;
  appliedAmount: number;
  remainingAmount: number;
}

export interface ApplyAdvancesResultDto {
  appliedAmount: number;
  paymentIds: string[];
}

export interface SettleAdvancesResultDto {
  refundedAmount: number;
  keptAmount: number;
}
