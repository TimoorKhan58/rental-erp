"use client";

import {
  Letterhead,
  PrintFooter,
  PrintPageFrame,
  SellerLine,
  StationerySpace,
} from "@/features/branding/components/letterhead";
import { useBranding } from "@/features/branding/use-branding";
import { assetUrl, type PrintoutSettings } from "@/lib/branding/branding.constants";
import { resolveLetterheadCompany, type LetterheadCompany } from "@/lib/branding/letterhead";
import { useCompanySettings } from "@/features/settings/hooks";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { RentalInvoiceLineItemsTable } from "./rental-invoice-line-items-table";
import type { RentalInvoiceResponse } from "../types";

type CustomerBillInfo = {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  customerCode?: string | null;
};

type RentalInvoicePrintBillProps = {
  invoice: RentalInvoiceResponse;
  customer?: CustomerBillInfo | null;
  orderNumber?: string | null;
  className?: string;
};

type RentalInvoiceBillViewProps = RentalInvoicePrintBillProps & {
  printout: PrintoutSettings;
  primaryColor: string | null;
  company: LetterheadCompany;
  logoUrl: string | null;
  /** How to pay, shown while something is owed. */
  bankDetails?: string | null;
  /** The settings preview uses its own id so only the real bill is printed. */
  documentId?: string;
};

/**
 * The printed bill. Settings → Branding → Printouts draws its sample with this
 * same component, so the preview and the real print cannot drift apart.
 */
export function RentalInvoiceBillView({
  invoice,
  customer,
  orderNumber,
  className,
  printout,
  primaryColor,
  company: letterheadCompany,
  logoUrl,
  bankDetails,
  documentId = "rental-invoice-print-bill",
}: RentalInvoiceBillViewProps) {
  return (
    // Paper is always white, so the bill always uses the light colours.
    <div
      id={documentId}
      className={cn("rc-light rc-paper bg-white text-foreground", className)}
    >
      <PrintPageFrame withFooter={printout.footerText !== ""}>
      {printout.stationeryMode ? (
        <StationerySpace topMm={printout.stationeryTopMm} />
      ) : (
        <Letterhead
          printout={printout}
          primaryColor={primaryColor}
          company={letterheadCompany}
          logoUrl={logoUrl}
        />
      )}
      <SellerLine printout={printout} company={letterheadCompany} />
      <header className="space-y-4 border-b border-border pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Customer bill
            </p>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {invoice.invoiceNumber}
            </h1>
            <p className="text-sm text-muted-foreground">
              Invoice date {formatDate(invoice.invoiceDate)}
              {invoice.dueDate ? ` · Due ${formatDate(invoice.dueDate)}` : ""}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Grand total
            </p>
            <p className="font-heading text-3xl font-semibold tabular-nums">
              {formatCurrency(invoice.grandTotal)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Paid {formatCurrency(invoice.paidAmount)} · Balance{" "}
              {formatCurrency(invoice.balance)}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1 text-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Bill to
            </p>
            <p className="font-medium">{customer?.name ?? "Customer"}</p>
            {customer?.customerCode ? (
              <p className="text-muted-foreground">{customer.customerCode}</p>
            ) : null}
            {customer?.phone ? (
              <p className="text-muted-foreground">{customer.phone}</p>
            ) : null}
            {customer?.address ? (
              <p className="text-muted-foreground">{customer.address}</p>
            ) : null}
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Rental order
            </p>
            <p className="font-medium">{orderNumber ?? invoice.rentalOrderId}</p>
            <p className="text-muted-foreground capitalize">
              Status: {invoice.status.toLowerCase().replaceAll("_", " ")}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-5">
        <RentalInvoiceLineItemsTable
          items={invoice.items}
          subtotal={invoice.subtotal}
          discount={invoice.discount}
          tax={invoice.tax}
          grandTotal={invoice.grandTotal}
        />
      </div>

      {bankDetails?.trim() && invoice.balance > 0 && invoice.status !== "VOID" ? (
        <div className="mt-5 space-y-1 border-t border-border pt-4 text-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            How to pay
          </p>
          <p className="whitespace-pre-line">{bankDetails}</p>
        </div>
      ) : null}

      {invoice.notes ? (
        <div className="mt-5 space-y-1 border-t border-border pt-4 text-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Notes
          </p>
          <p className="text-muted-foreground">{invoice.notes}</p>
        </div>
      ) : null}
      </PrintPageFrame>
      <PrintFooter printout={printout} primaryColor={primaryColor} />
    </div>
  );
}

export function RentalInvoicePrintBill(
  props: RentalInvoicePrintBillProps & { documentId?: string },
) {
  const { data: company } = useCompanySettings();
  const { branding } = useBranding();
  const letterheadCompany = resolveLetterheadCompany(company);
  const logoUrl = assetUrl(branding.assets.logoLight) ?? (letterheadCompany.legacyLogoUrl || null);

  return (
    <RentalInvoiceBillView
      {...props}
      printout={branding.printout}
      primaryColor={branding.look.primaryColor}
      company={letterheadCompany}
      logoUrl={logoUrl}
      bankDetails={company?.bankDetails}
    />
  );
}
