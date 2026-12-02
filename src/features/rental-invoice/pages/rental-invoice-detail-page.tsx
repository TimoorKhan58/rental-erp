"use client";

import { NextStepCard } from "@/components/shared";

import { localDateInputValue } from "@/lib/utils/local-date";

import { getRentalInvoiceNextStep } from "../mappers/rental-invoice-next-step";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRightIcon,
  ClipboardListIcon,
  MessageCircleIcon,
  PencilIcon,
  PhoneIcon,
  PrinterIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState, useRef } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { SectionCard } from "@/components/design-system/card";
import { AppButton } from "@/components/design-system/button";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import {
  buildWorkflowDetailBreadcrumbs,
  resolveRentalWorkflowParent,
} from "@/features/rental-order/navigation/rental-workflow-breadcrumbs";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { useCustomer } from "@/features/customer/hooks";
import { useCompanySettings, useOrganizationName } from "@/features/settings/hooks";
import { useApplyAdvances, useOrderAdvances } from "@/features/advance/hooks";
import { buildInvoiceWhatsAppLink } from "../mappers/invoice-whatsapp";
import { usePaymentPermissions } from "@/features/payment/hooks";
import {
  canIssueRentalInvoice,
  canVoidRentalInvoice,
  getRentalInvoiceLineItemCount,
  getRentalInvoicePaymentProgress,
} from "../mappers";
import {
  useConvertMissingToLoss,
  useRentalInvoice,
  useRentalInvoiceFilterOptions,
  useRentalInvoicePermissions,
} from "../hooks";
import { RentalInvoiceLineItemsTable } from "../components/rental-invoice-line-items-table";
import { RentalInvoiceJournalSection } from "../components/rental-invoice-journal-section";
import { RentalInvoicePaymentsSection } from "../components/rental-invoice-payments-section";
import { RentalInvoicePaymentProgressBar } from "../components/rental-invoice-payment-progress-bar";
import { RentalInvoiceStatusBadge } from "../components/rental-invoice-status-badge";
import { RentalInvoiceStatusTimeline } from "../components/rental-invoice-status-timeline";
import { ConfirmModal } from "@/components/design-system/modal";
import { EditInvoiceAdditionalChargesDialog } from "../dialogs/edit-invoice-additional-charges-dialog";
import { IssueRentalInvoiceDialog } from "../dialogs/issue-rental-invoice-dialog";
import { VoidRentalInvoiceDialog } from "../dialogs/void-rental-invoice-dialog";
import { useRentalOrder } from "@/features/rental-order/hooks";
import { RentalInvoicePrintPreviewDialog } from "../dialogs/rental-invoice-print-preview-dialog";

type RentalInvoiceDetailPageProps = {
  invoiceId: string;
};

export function RentalInvoiceDetailPage({ invoiceId }: RentalInvoiceDetailPageProps) {
  const router = useRouter();
  const { data: invoice, isLoading, isError, error, refetch } = useRentalInvoice(invoiceId);
  const { canIssue, canVoid, canUpdate } = useRentalInvoicePermissions();
  const { canCreate: canCreatePayment } = usePaymentPermissions();
  const orderAdvances = useOrderAdvances(invoice?.rentalOrderId ?? "", canCreatePayment);
  const applyAdvances = useApplyAdvances();
  // A double click lands before the button can switch itself off.
  const applyingAdvances = useRef(false);
  const applyAdvanceOnce = (id: string) => {
    if (applyingAdvances.current) return;
    applyingAdvances.current = true;
    applyAdvances.mutate(id, {
      onSettled: () => {
        applyingAdvances.current = false;
      },
    });
  };
  const { rentalOrderLabelById } = useRentalInvoiceFilterOptions();
  const { data: customer } = useCustomer(invoice?.customerId ?? "");
  // Older orders are not in the list of recent ones the label comes from.
  const { data: rentalOrder } = useRentalOrder(invoice?.rentalOrderId ?? "");
  const { organizationName } = useOrganizationName();
  const { data: companySettings } = useCompanySettings(true);
  const convertMissingToLoss = useConvertMissingToLoss();

  const [issueOpen, setIssueOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [chargesOpen, setChargesOpen] = useState(false);
  const [convertMissingOpen, setConvertMissingOpen] = useState(false);

  const metrics = useMemo(() => {
    if (!invoice) {
      return null;
    }

    return {
      lineItemCount: getRentalInvoiceLineItemCount(invoice),
      paymentProgress: getRentalInvoicePaymentProgress(invoice),
      hasMissing: invoice.items.some((item) => item.missingQuantity > 0),
    };
  }, [invoice]);

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading invoice details..." />
      </PageContainer>
    );
  }

  if (isError || !invoice || !metrics) {
    return (
      <PageContainer>
        <div
          className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
          role="alert"
        >
          <p className="text-sm font-medium">Invoice not found</p>
          <p className="text-sm text-muted-foreground">
            {error?.message ?? "The requested invoice could not be loaded."}
          </p>
          <div className="flex gap-2">
            <AppButton variant="outline" onClick={() => void refetch()}>
              Try again
            </AppButton>
            <AppButton variant="outline" render={<Link href={ROUTES.rentalInvoices} />}>
              Back to list
            </AppButton>
          </div>
        </div>
      </PageContainer>
    );
  }

  const rentalOrderLabel =
    rentalOrderLabelById.get(invoice.rentalOrderId) ?? rentalOrder?.orderNumber;
  const rentalParent = resolveRentalWorkflowParent({
    rentalOrderId: invoice.rentalOrderId,
    rentalOrderNumber: rentalOrderLabel,
  });
  // Opens the owner's own WhatsApp with the bill message typed in; nothing is
  // sent for them. Not offered for drafts or cancelled invoices.
  const whatsAppLink =
    invoice.status !== "DRAFT" && invoice.status !== "VOID"
      ? buildInvoiceWhatsAppLink({
          phone: customer?.phone,
          customerName: customer?.name ?? "",
          businessName: organizationName,
          invoiceNumber: invoice.invoiceNumber,
          orderNumber: rentalOrderLabel,
          total: formatCurrency(invoice.grandTotal),
          balance: formatCurrency(invoice.balance),
          balanceIsZero: invoice.balance <= 0,
          payTo: companySettings?.bankDetails,
        })
      : null;
  const canRecordPayment =
    canCreatePayment &&
    invoice.status !== "VOID" &&
    invoice.status !== "DRAFT" &&
    invoice.balance > 0;
  // Advance paid before the rental that has not been used on a bill yet.
  const heldAdvance = canRecordPayment ? (orderAdvances.data?.remainingAmount ?? 0) : 0;

  return (
    <PageContainer className="space-y-5 print:space-y-4">
      <div className="print:hidden">
      <PageHeader
        title={invoice.invoiceNumber}
        description={customer?.name ?? invoice.customerId}
        breadcrumbs={buildWorkflowDetailBreadcrumbs({
          rentalParent,
          module: { label: "Invoices", href: ROUTES.rentalInvoices },
          currentLabel: invoice.invoiceNumber,
        })}
        actions={
          <>
            {heldAdvance > 0 ? (
              <AppButton
                variant="outline"
                loading={applyAdvances.isPending}
                onClick={() => applyAdvanceOnce(invoice.id)}
              >
                Use advance ({formatCurrency(heldAdvance)})
              </AppButton>
            ) : null}
            {whatsAppLink ? (
              <AppButton
                variant="outline"
                leftIcon={<MessageCircleIcon className="size-4" aria-hidden="true" />}
                render={<a href={whatsAppLink} target="_blank" rel="noopener noreferrer" />}
              >
                Send on WhatsApp
              </AppButton>
            ) : null}
            <AppButton
              variant="outline"
              leftIcon={<PrinterIcon className="size-4" aria-hidden="true" />}
              onClick={() => setPrintPreviewOpen(true)}
            >
              Print or save as PDF
            </AppButton>
            {canUpdate && invoice.status === "DRAFT" ? (
              <AppButton
                variant="outline"
                leftIcon={<PencilIcon className="size-4" aria-hidden="true" />}
                onClick={() => setChargesOpen(true)}
              >
                Additional charges
              </AppButton>
            ) : null}
            {canUpdate && invoice.status === "DRAFT" && metrics.hasMissing ? (
              <AppButton
                variant="outline"
                leftIcon={<ClipboardListIcon className="size-4" aria-hidden="true" />}
                loading={convertMissingToLoss.isPending}
                onClick={() => setConvertMissingOpen(true)}
              >
                Convert missing to loss
              </AppButton>
            ) : null}
            {canVoid && canVoidRentalInvoice(invoice.status) ? (
              <AppButton
                variant="destructive"
                leftIcon={<XIcon className="size-4" aria-hidden="true" />}
                onClick={() => setVoidOpen(true)}
              >
                Void
              </AppButton>
            ) : null}
          </>
        }
      />

      <NextStepCard
        step={getRentalInvoiceNextStep(invoice, localDateInputValue())}
        allowed={(() => {
          const kind = getRentalInvoiceNextStep(invoice, localDateInputValue()).action?.kind;
          if (kind === "issue") return canIssue && canIssueRentalInvoice(invoice.status);
          if (kind === "link") return canRecordPayment;
          return true;
        })()}
        onAction={() => setIssueOpen(true)}
      />
      </div>

      <section
        className="space-y-5 rounded-md border border-border bg-card p-4 sm:p-5 print:hidden"
        aria-label="Invoice financial overview"
      >
          {/*
            One overview (UI revamp step 5): status, total and the money facts,
            each said once. The status badge and the due date used to show twice.
          */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <RentalInvoiceStatusBadge status={invoice.status} />
              <p className="text-sm text-muted-foreground">
                Invoiced {formatDate(invoice.invoiceDate)} · for{" "}
                <Link
                  href={ROUTES.rentalOrderDetail(invoice.rentalOrderId)}
                  className="text-foreground underline underline-offset-2 hover:text-primary"
                >
                  {rentalOrderLabel ? `order ${rentalOrderLabel}` : "its order"}
                </Link>
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[length:var(--text-small)] text-muted-foreground">Grand total</p>
              <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
                {formatCurrency(invoice.grandTotal)}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 lg:grid-cols-4">
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[length:var(--text-small)] text-muted-foreground">Paid</dt>
              <dd className="text-sm font-medium tabular-nums">
                {formatCurrency(invoice.paidAmount)}
                <span className="font-normal text-muted-foreground"> · {metrics.paymentProgress}%</span>
              </dd>
              {invoice.status !== "VOID" ? (
                <dd className="max-w-40 pt-1">
                  <RentalInvoicePaymentProgressBar invoice={invoice} />
                </dd>
              ) : null}
            </div>
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[length:var(--text-small)] text-muted-foreground">Still to collect</dt>
              <dd className="text-sm font-medium tabular-nums">{formatCurrency(invoice.balance)}</dd>
            </div>
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[length:var(--text-small)] text-muted-foreground">Due</dt>
              <dd className="text-sm font-medium">
                {invoice.dueDate ? formatDate(invoice.dueDate) : "No due date"}
              </dd>
            </div>
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[length:var(--text-small)] text-muted-foreground">Last updated</dt>
              <dd className="text-sm">{formatDateTime(invoice.updatedAt)}</dd>
            </div>
          </dl>
      </section>

      <div className="app-grid print:hidden">
        <div className="min-w-0 space-y-5 sm:col-span-6 lg:col-span-8">
          <SectionCard title="Charges">
            <RentalInvoiceLineItemsTable
              items={invoice.items}
              subtotal={invoice.subtotal}
              discount={invoice.discount}
              tax={invoice.tax}
              grandTotal={invoice.grandTotal}
            />
          </SectionCard>

          {canVoid && canVoidRentalInvoice(invoice.status) ? (
            <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              An invoice that already has payments counted against it cannot be voided.
            </p>
          ) : null}

          {invoice.notes ? (
            <SectionCard title="Notes">
              <p className="text-sm text-muted-foreground">{invoice.notes}</p>
            </SectionCard>
          ) : null}

          <RentalInvoicePaymentsSection invoice={invoice} />
        </div>

        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-4">
          <SectionCard
            title="Customer"
            actions={
              customer ? (
                <AppButton
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />}
                  render={<Link href={ROUTES.customerDetail(customer.id)} />}
                >
                  Open
                </AppButton>
              ) : null
            }
          >
            <div className="space-y-2 text-sm">
              <p className="font-medium">{customer?.name ?? invoice.customerId}</p>
              {customer?.phone ? (
                <a
                  href={`tel:${customer.phone}`}
                  className="flex items-center gap-2 hover:text-primary hover:underline"
                >
                  <PhoneIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {customer.phone}
                </a>
              ) : null}
              {customer?.customerCode ? (
                <p className="text-[length:var(--text-small)] text-muted-foreground">
                  Customer code {customer.customerCode}
                </p>
              ) : null}
            </div>
          </SectionCard>

          {/* Where the invoice is, with the dates it got there. */}
          <SectionCard title="Status">
            <RentalInvoiceStatusTimeline status={invoice.status} />
            <dl className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatDateTime(invoice.createdAt)}</dd>
              </div>
              {invoice.issuedAt ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Issued</dt>
                  <dd>{formatDateTime(invoice.issuedAt)}</dd>
                </div>
              ) : null}
              {invoice.voidedAt ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Voided</dt>
                  <dd>{formatDateTime(invoice.voidedAt)}</dd>
                </div>
              ) : null}
            </dl>
          </SectionCard>

          <RentalInvoiceJournalSection invoiceId={invoice.id} />
        </div>
      </div>

      <IssueRentalInvoiceDialog
        invoice={invoice}
        open={issueOpen}
        onOpenChange={setIssueOpen}
      />

      <VoidRentalInvoiceDialog
        invoice={invoice}
        open={voidOpen}
        onOpenChange={setVoidOpen}
        onVoided={() => router.push(ROUTES.rentalInvoices)}
      />

      <RentalInvoicePrintPreviewDialog
        invoice={invoice}
        customer={customer}
        orderNumber={rentalOrderLabel}
        open={printPreviewOpen}
        onOpenChange={setPrintPreviewOpen}
      />

      <EditInvoiceAdditionalChargesDialog
        invoice={invoice}
        open={chargesOpen}
        onOpenChange={setChargesOpen}
      />

      <ConfirmModal
        open={convertMissingOpen}
        onOpenChange={setConvertMissingOpen}
        title="Convert missing to loss"
        description="Add a charge to this draft invoice for each item that never came back, at its replacement price?"
        confirmLabel="Convert to loss"
        onConfirm={() => {
          void convertMissingToLoss.mutateAsync(invoice.id).then(() => {
            setConvertMissingOpen(false);
          });
        }}
        isLoading={convertMissingToLoss.isPending}
      />
    </PageContainer>
  );
}
