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
