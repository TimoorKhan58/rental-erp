"use client";

import { NextStepCard } from "@/components/shared";

import { localDateInputValue } from "@/lib/utils/local-date";

import { getRentalInvoiceNextStep } from "../mappers/rental-invoice-next-step";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ClipboardListIcon,
  MessageCircleIcon,
  PencilIcon,
  PrinterIcon,
  ReceiptIcon,
  UsersIcon,
  WalletIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { SectionCard } from "@/components/design-system/card";
import { AppButton } from "@/components/design-system/button";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import {
  buildWorkflowDetailBreadcrumbs,
  rentalOrderBackHref,
  rentalOrderBackLabel,
  resolveRentalWorkflowParent,
} from "@/features/rental-order/navigation/rental-workflow-breadcrumbs";
import { cn, formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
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
import { PaymentStatusBadge } from "../components/payment-status-badge";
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
import { RentalInvoicePrintPreviewDialog } from "../dialogs/rental-invoice-print-preview-dialog";

type RentalInvoiceDetailPageProps = {
  invoiceId: string;
};

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  const display =
    value === null || value === undefined || (typeof value === "string" && !value.trim())
      ? "—"
      : String(value);

  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm">{display}</dd>
    </div>
  );
}

function MetricTile({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        {icon}
      </div>
      <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function RelatedEntityCard({
  title,
  icon,
  iconClass,
  fields,
  href,
  linkLabel,
}: {
  title: string;
  icon: React.ReactNode;
  iconClass: string;
  fields: Array<{ label: string; value: string | null | undefined }>;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <SectionCard title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl",
              iconClass,
            )}
          >
            {icon}
          </div>
          <dl className="grid flex-1 gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <DetailField key={field.label} label={field.label} value={field.value} />
            ))}
          </dl>
        </div>
        {href && linkLabel ? (
          <AppButton
            variant="outline"
            size="sm"
            rightIcon={<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />}
            render={<Link href={href} />}
          >
            {linkLabel}
          </AppButton>
        ) : null}
      </div>
    </SectionCard>
  );
}

export function RentalInvoiceDetailPage({ invoiceId }: RentalInvoiceDetailPageProps) {
  const router = useRouter();
  const { data: invoice, isLoading, isError, error, refetch } = useRentalInvoice(invoiceId);
  const { canIssue, canVoid, canUpdate } = useRentalInvoicePermissions();
  const { canCreate: canCreatePayment } = usePaymentPermissions();
  const orderAdvances = useOrderAdvances(invoice?.rentalOrderId ?? "", canCreatePayment);
  const applyAdvances = useApplyAdvances();
  const { rentalOrderLabelById } = useRentalInvoiceFilterOptions();
  const { data: customer } = useCustomer(invoice?.customerId ?? "");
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

  const rentalOrderLabel = rentalOrderLabelById.get(invoice.rentalOrderId);
  const rentalParent = resolveRentalWorkflowParent({
    rentalOrderId: invoice.rentalOrderId,
    rentalOrderNumber: rentalOrderLabel,
  });
  const rentalBackHref = rentalOrderBackHref(rentalParent);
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
            {rentalBackHref && rentalParent ? (
              <AppButton
                leftIcon={<ArrowLeftIcon className="size-4" aria-hidden="true" />}
                render={<Link href={rentalBackHref} />}
              >
                {rentalOrderBackLabel(rentalParent)}
              </AppButton>
            ) : null}
            <AppButton
              variant="outline"
              leftIcon={<ArrowLeftIcon className="size-4" aria-hidden="true" />}
              render={<Link href={ROUTES.rentalInvoices} />}
            >
              All invoices
            </AppButton>
            {heldAdvance > 0 ? (
              <AppButton
                variant="outline"
                loading={applyAdvances.isPending}
                onClick={() => applyAdvances.mutate(invoice.id)}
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    Invoice
                  </p>
                  <RentalInvoiceStatusBadge status={invoice.status} />
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    Collection
                  </p>
                  <PaymentStatusBadge
                    status={invoice.status}
                    balance={invoice.balance}
                    paidAmount={invoice.paidAmount}
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Invoiced {formatDate(invoice.invoiceDate)}
                {invoice.dueDate ? ` · Due ${formatDate(invoice.dueDate)}` : ""} · Last updated{" "}
                {formatDateTime(invoice.updatedAt)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Grand total
              </p>
              <p className="font-heading text-3xl font-semibold tracking-tight tabular-nums">
                {formatCurrency(invoice.grandTotal)}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <MetricTile
              label="Paid"
              value={formatCurrency(invoice.paidAmount)}
              hint={`${metrics.paymentProgress}% collected`}
              icon={<WalletIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
            />
            <MetricTile
              label="Outstanding"
              value={formatCurrency(invoice.balance)}
              hint="Remaining balance"
              icon={<ReceiptIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
            />
            <MetricTile
              label="Due date"
              value={invoice.dueDate ? formatDate(invoice.dueDate) : "Not set"}
              hint="Payment due date"
              icon={<CalendarIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
            />
          </div>

          {invoice.status !== "VOID" ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Payment collection</span>
                  <span className="text-muted-foreground tabular-nums">
                    {metrics.paymentProgress}%
                  </span>
                </div>
                <RentalInvoicePaymentProgressBar invoice={invoice} size="md" />
              </div>
          ) : null}
      </section>

      <div className="app-grid print:hidden">
        <div className="min-w-0 space-y-5 sm:col-span-6 lg:col-span-8">
          <SectionCard
            title="Charges"
            description="Everything this invoice charges for."
          >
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

          <RelatedEntityCard
            title="Customer"
            icon={<UsersIcon className="size-5" aria-hidden="true" />}
            iconClass="bg-primary/12 text-primary"
            fields={[
              { label: "Name", value: customer?.name },
              { label: "Customer code", value: customer?.customerCode },
              { label: "Phone", value: customer?.phone },
            ]}
            href={customer ? ROUTES.customerDetail(customer.id) : undefined}
            linkLabel="View customer"
          />

          <RelatedEntityCard
            title="Rental order"
            icon={<ClipboardListIcon className="size-5" aria-hidden="true" />}
            iconClass="bg-info/12 text-info"
            fields={[{ label: "Order number", value: rentalOrderLabel }]}
            href={ROUTES.rentalOrderDetail(invoice.rentalOrderId)}
            linkLabel="View rental order"
          />

          <RentalInvoicePaymentsSection invoice={invoice} />
        </div>

        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-4">
          <SectionCard
            title="Where it is now"
            actions={<RentalInvoiceStatusBadge status={invoice.status} />}
          >
            <RentalInvoiceStatusTimeline status={invoice.status} />
          </SectionCard>

          <SectionCard title="History">
            <dl className="space-y-4">
              <DetailField label="Created" value={formatDateTime(invoice.createdAt)} />
              <DetailField
                label="Issued at"
                value={invoice.issuedAt ? formatDateTime(invoice.issuedAt) : null}
              />
              <DetailField
                label="Voided at"
                value={invoice.voidedAt ? formatDateTime(invoice.voidedAt) : null}
              />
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
