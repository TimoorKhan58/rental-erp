export type AdvanceResponse = {
  id: string;
  advanceNumber: string;
  rentalOrderId: string;
  customerId: string;
  advanceDate: string;
  paymentMethod: string;
  amount: number;
  appliedAmount: number;
  remainingAmount: number;
  referenceNumber: string | null;
  notes: string | null;
  status: "ACTIVE" | "VOID";
  createdAt: string;
};

export type OrderAdvancesResponse = {
  items: AdvanceResponse[];
  totalAmount: number;
  appliedAmount: number;
  remainingAmount: number;
};

export type CreateAdvancePayload = {
  /** Same id on every try of one save, so a repeat cannot be saved twice. */
  id?: string;
  advanceDate: string;
  paymentMethod: string;
  amount: number;
  referenceNumber?: string | null;
  notes?: string | null;
};
