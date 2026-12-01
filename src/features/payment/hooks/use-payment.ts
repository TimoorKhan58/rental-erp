import { useQuery } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { PERMISSIONS } from "@/shared/application/authorization/permissions";
import { queryKeys } from "@/lib/query";
import { useAppMutation } from "@/lib/query";
import { getCurrentUserPermissions } from "@/features/customer/services";
import { getCustomers } from "@/features/customer/services";
import { getRentalInvoices } from "@/features/rental-invoice/services";
import type { ListPaymentsParams } from "../types";
import {
  createPayment,
  getPayment,
  getPaymentSummary,
  getPayments,
  postPayment,
  updatePayment,
  voidPayment,
} from "../services";
import { fetchAllPages, fetchAllWithStatuses } from "@/lib/api/fetch-all-pages";
import { STATUS_LABELS as INVOICE_STATUS_LABELS } from "@/features/rental-invoice/mappers/rental-invoice-status.mapper";

type LookupOption = {
  id: string;
  label: string;
  keywords?: string;
};


const PAYABLE_INVOICE_STATUSES = ["ISSUED", "PARTIALLY_PAID"] as const;

export function usePaymentPermissions() {
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.permissions.me(),
    queryFn: getCurrentUserPermissions,
    staleTime: 5 * 60_000,
  });

  const permissions = data?.permissions ?? [];

  return {
    isLoading,
    canRead: permissions.includes(PERMISSIONS.payments.read),
    canCreate: permissions.includes(PERMISSIONS.payments.create),
    canUpdate: permissions.includes(PERMISSIONS.payments.update),
    canPost: permissions.includes(PERMISSIONS.payments.post),
    canVoid: permissions.includes(PERMISSIONS.payments.void),
    canDelete: permissions.includes(PERMISSIONS.payments.void),
  };
}

export function usePaymentFilterOptions() {
  const customers = useQuery({
    queryKey: queryKeys.customers.list({ pageSize: 100, isActive: true }),
    queryFn: () => fetchAllPages(getCustomers, { isActive: true }),
    staleTime: 5 * 60_000,
  });

  const rentalInvoices = useQuery({
    queryKey: queryKeys.rentalInvoices.list({ pageSize: 100 }),
    queryFn: () => getRentalInvoices({ pageSize: 100 }),
    staleTime: 5 * 60_000,
  });

  const customerOptions: LookupOption[] = (customers.data?.items ?? []).map((item) => ({
    id: item.id,
    label: `${item.customerCode} — ${item.name}`,
    keywords: item.phone,
  }));

  const invoiceOptions = (rentalInvoices.data?.items ?? []).map((item) => ({
    id: item.id,
    customerId: item.customerId,
    label: `${item.invoiceNumber} (${INVOICE_STATUS_LABELS[item.status as keyof typeof INVOICE_STATUS_LABELS] ?? item.status})`,
    balance: item.balance,
    status: item.status,
  }));

  const customerLabelById = new Map(customerOptions.map((item) => [item.id, item.label]));
  const invoiceLabelById = new Map(invoiceOptions.map((item) => [item.id, item.label]));

  return {
    customerOptions,
    invoiceOptions,
    customerLabelById,
    invoiceLabelById,
    isLoading: customers.isLoading || rentalInvoices.isLoading,
  };
}

export function usePaymentSummaryStats() {
  const summaryQuery = useQuery({
    queryKey: queryKeys.payments.summary({}),
    queryFn: () => getPaymentSummary({}),
    staleTime: 60_000,
  });

  return {
    stats: summaryQuery.data?.stats,
    statusCounts: summaryQuery.data?.statusCounts,
    methodCounts: summaryQuery.data?.methodCounts,
    isLoading: summaryQuery.isLoading,
  };
}

export function usePayableInvoices(customerId: string) {
  return useQuery({
    // Every unpaid invoice of this customer, however old (QA X5).
    queryKey: queryKeys.rentalInvoices.list({ customerId, statuses: PAYABLE_INVOICE_STATUSES }),
    queryFn: () => fetchAllWithStatuses(getRentalInvoices, PAYABLE_INVOICE_STATUSES, { customerId }),
    enabled: Boolean(customerId),
    select: (data) =>
      data.items.filter((invoice) =>
        PAYABLE_INVOICE_STATUSES.includes(
          invoice.status as (typeof PAYABLE_INVOICE_STATUSES)[number],
        ),
      ),
    staleTime: 60_000,
  });
}

/**
 * Payments recorded on an invoice but not posted yet. The server counts them
 * against what can still be paid, so the form must too.
 */
export function usePendingInvoiceAmount(rentalInvoiceId: string) {
  return useQuery({
    queryKey: queryKeys.payments.list({ rentalInvoiceId, status: "PENDING", all: true }),
    queryFn: () => fetchAllPages(getPayments, { rentalInvoiceId, status: "PENDING" }),
    enabled: Boolean(rentalInvoiceId),
    select: (data) =>
      Math.round(data.items.reduce((sum, payment) => sum + payment.amount, 0) * 100) / 100,
    staleTime: 0,
  });
}

export function usePayments(params: ListPaymentsParams) {
  return useQuery({
    queryKey: queryKeys.payments.list(params),
    queryFn: () => getPayments(params),
  });
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: queryKeys.payments.detail(id),
    queryFn: () => getPayment(id),
    enabled: Boolean(id),
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: createPayment,
    showSuccessToast: true,
    successMessage: "Payment recorded successfully.",
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.summaries() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.summaries() }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.rentalInvoices.detail(data.rentalInvoiceId),
        }),
      ]);
    },
  });
}

export function useUpdatePayment() {
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updatePayment>[1];
    }) => updatePayment(id, payload),
    showSuccessToast: true,
    successMessage: "Payment updated successfully.",
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.payments.detail(id) });

      const previous = queryClient.getQueryData(queryKeys.payments.detail(id));

      if (previous) {
        queryClient.setQueryData(queryKeys.payments.detail(id), {
          ...previous,
          ...payload,
          updatedAt: new Date().toISOString(),
        });
      }

      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.payments.detail(id), context.previous);
      }
    },
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.summaries() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.detail(data.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.summaries() }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.rentalInvoices.detail(data.rentalInvoiceId),
        }),
      ]);
    },
  });
}

export function usePostPayment() {
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: postPayment,
    showSuccessToast: true,
    successMessage: "Payment posted successfully.",
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.summaries() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.detail(data.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.summaries() }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.rentalInvoices.detail(data.rentalInvoiceId),
        }),
      ]);
    },
  });
}

export function useVoidPayment() {
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: voidPayment,
    showSuccessToast: true,
    successMessage: "Payment voided.",
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.summaries() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.payments.detail(data.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rentalInvoices.summaries() }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.rentalInvoices.detail(data.rentalInvoiceId),
        }),
      ]);
    },
  });
}

/** Backend has no hard delete — void is the cancellation mechanism. */
export function useDeletePayment() {
  return useVoidPayment();
}
