"use client";

import { useBranding } from "@/features/branding/use-branding";
import { useCompanySettings } from "@/features/settings/hooks";
import { getActiveLocaleConfig } from "@/lib/i18n/locale-config";
import { resolveLetterheadCompany, type LetterheadCompany } from "@/lib/branding/letterhead";
import { formatDate, formatNumber } from "@/lib/utils";
import type { RentalInvoiceResponse } from "../types";
import { invoiceStamp, toPrintLines } from "./invoice-print-lines";

type ReceiptCustomer = { name?: string | null; phone?: string | null };

type RentalInvoiceReceiptViewProps = {
  invoice: RentalInvoiceResponse;
  customer?: ReceiptCustomer | null;
  orderNumber?: string | null;
  company: LetterheadCompany;
  footerText?: string;
  documentId?: string;
};

const money = (value: number) =>
  formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Rule() {
  return <div aria-hidden="true" className="my-1.5 border-t border-dashed border-black" />;
}

function Row({ left, right, bold }: { left: React.ReactNode; right: React.ReactNode; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? "text-[13px] font-bold" : ""}`}>
      <span className="min-w-0">{left}</span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

/**
 * The invoice as a till slip for an 80 mm receipt printer: black only, one
 * narrow column, nothing that needs colour.
 */
export function RentalInvoiceReceiptView({
  invoice,
  customer,
  orderNumber,
  company,
  footerText,
  documentId = "rental-invoice-receipt",
}: RentalInvoiceReceiptViewProps) {
  const lines = toPrintLines(invoice.items);
  const stamp = invoiceStamp(invoice);
  const currency = getActiveLocaleConfig().currency;

  return (
    <div
      id={documentId}
      data-testid="invoice-receipt"
      className="rc-light mx-auto w-[72mm] bg-white font-mono text-[11.5px] leading-[1.35] text-black"
    >
      <div className="text-center">
        {company.name ? <p className="text-[15px] font-bold leading-tight">{company.name}</p> : null}
        {company.place ? <p>{company.place}</p> : null}
        {company.contact ? <p>{company.contact}</p> : null}
        {company.taxId ? <p>NTN {company.taxId}</p> : null}
      </div>
      <Rule />
      <p className="text-center text-[13px] font-bold uppercase tracking-widest">Invoice</p>
      <Row left="No." right={invoice.invoiceNumber} />
      <Row left="Date" right={formatDate(invoice.invoiceDate)} />
      {orderNumber ? <Row left="Order" right={orderNumber} /> : null}
      {customer?.name ? <Row left="Customer" right={customer.name} /> : null}
      {customer?.phone ? <Row left="Phone" right={customer.phone} /> : null}
      <Rule />
      {lines.map((line) => (
        <div key={line.id} className="mb-1">
          <p className="font-semibold">{line.description}</p>
          <Row
            left={
              line.rate === null
                ? `${formatNumber(line.quantity)} (no charge)`
                : `${formatNumber(line.quantity)} x ${money(line.rate)}${line.days ? ` x ${line.days}d` : ""}`
            }
            right={line.amount === null ? "-" : money(line.amount)}
          />
        </div>
      ))}
      <Rule />
      <Row left="Subtotal" right={money(invoice.subtotal)} />
      {invoice.discount > 0 ? <Row left="Discount" right={`-${money(invoice.discount)}`} /> : null}
      {invoice.tax > 0 ? <Row left="Tax" right={money(invoice.tax)} /> : null}
      <Row bold left={`TOTAL ${currency}`} right={money(invoice.grandTotal)} />
      <Row left="Paid" right={money(invoice.paidAmount)} />
      <Row bold left="BALANCE" right={money(invoice.status === "VOID" ? 0 : invoice.balance)} />
      <Rule />
      <p className="text-center font-bold uppercase tracking-widest">*** {stamp.label} ***</p>
      {footerText ? <p className="mt-1 whitespace-pre-line text-center">{footerText}</p> : null}
      {footerText ? null : <p className="mt-1 text-center">Thank you! Please come again.</p>}
      <p className="text-center text-[10px]">Printed {formatDate(new Date())}</p>
    </div>
  );
}

export function RentalInvoiceReceipt(
  props: Omit<RentalInvoiceReceiptViewProps, "company" | "footerText">,
) {
  const { data: company } = useCompanySettings();
  const { branding } = useBranding();
  return (
    <RentalInvoiceReceiptView
      {...props}
      company={resolveLetterheadCompany(company)}
      footerText={branding.printout.footerText}
    />
  );
}
