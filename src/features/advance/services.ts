import { apiGet, apiPost } from "@/lib/api";

import type {
  AdvanceResponse,
  CreateAdvancePayload,
  OrderAdvancesResponse,
} from "./types";

export function getOrderAdvances(rentalOrderId: string): Promise<OrderAdvancesResponse> {
  return apiGet<OrderAdvancesResponse>(`/rental-orders/${rentalOrderId}/advances`);
}

export function createAdvance(
  rentalOrderId: string,
  payload: CreateAdvancePayload,
): Promise<AdvanceResponse> {
  return apiPost<AdvanceResponse>(`/rental-orders/${rentalOrderId}/advances`, payload);
}

export function voidAdvance(id: string): Promise<AdvanceResponse> {
  return apiPost<AdvanceResponse>(`/advances/${id}/void`, {});
}

export function settleAdvancesOnCancel(
  rentalOrderId: string,
  keepAmount: number,
): Promise<{ refundedAmount: number; keptAmount: number }> {
  return apiPost(`/rental-orders/${rentalOrderId}/advances/settle`, { keepAmount });
}

export function applyAdvancesToInvoice(
  invoiceId: string,
): Promise<{ appliedAmount: number; paymentIds: string[] }> {
  return apiPost(`/rental-invoices/${invoiceId}/apply-advances`, {});
}
