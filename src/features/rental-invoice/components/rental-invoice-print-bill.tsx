"use client";

import type { CSSProperties } from "react";

import {
  Letterhead,
  PrintFooter,
  PrintPageFrame,
  SellerLine,
  StationerySpace,
} from "@/features/branding/components/letterhead";
import { useBranding } from "@/features/branding/use-branding";
import { getActiveLocaleConfig } from "@/lib/i18n/locale-config";
import {
  assetUrl,
  type PrintoutSettings,
} from "@/lib/branding/branding.constants";
import {
  printInk,
  resolveLetterheadCompany,
  type LetterheadCompany,
} from "@/lib/branding/letterhead";
import { useCompanySettings } from "@/features/settings/hooks";
import { cn, formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { amountInWords } from "@/lib/utils/amount-in-words";
import type { RentalInvoiceResponse } from "../types";
import { invoiceStamp, toPrintLines } from "./invoice-print-lines";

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
  /** Sales tax registration number, shown when the bill carries tax. */
  salesTaxNumber?: string | null;
  /** The settings preview uses its own id so only the real bill is printed. */
  documentId?: string;
};

/** Colours survive printing (browsers drop backgrounds unless told not to). */
const EXACT: CSSProperties = {
  printColorAdjust: "exact",
  WebkitPrintColorAdjust: "exact",
};

const STAMP_COLOUR = {
  paid: "#15803d",
  due: "#b45309",
  void: "#b91c1c",
  draft: "#6b7280",
} as const;

const amount = (value: number) =>
  formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6b7280]">
      {children}
    </p>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-0.5">
      <dt className="text-[#6b7280]">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-[#111827]">
        {value}
      </dd>
    </div>
  );
}

/**
 * The printed A4 invoice. Settings → Branding → Printouts draws its sample with
 * this same component, so the preview and the real print cannot drift apart.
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
  salesTaxNumber,
  documentId = "rental-invoice-print-bill",
}: RentalInvoiceBillViewProps) {
  const ink = printInk(printout, primaryColor);
  const lines = toPrintLines(invoice.items);
  const hasDays = lines.some((line) => line.days !== null);
  const stamp = invoiceStamp(invoice);
  const owed = invoice.balance > 0 && invoice.status !== "VOID";
  const title =
    invoice.tax > 0 && salesTaxNumber?.trim() ? "Sales tax invoice" : "Invoice";

  return (
    // Paper is always white, so the bill always uses the light colours.
    <div
      id={documentId}
      data-testid="invoice-a4"
      className={cn(
        "rc-light rc-paper relative bg-white text-[13px] text-[#111827]",
        className,
      )}
    >
      {invoice.status === "VOID" || invoice.status === "DRAFT" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <span
            className="-rotate-[24deg] text-[120px] font-bold uppercase tracking-widest"
            style={{ color: STAMP_COLOUR[stamp.tone], opacity: 0.08, ...EXACT }}
          >
            {stamp.label}
          </span>
        </div>
      ) : null}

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

        {/* Title and the invoice's own details */}
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1
              className="font-heading text-[28px] font-bold uppercase leading-none tracking-[0.06em]"
              style={{ color: ink }}
            >
              {title}
            </h1>
            <p
              data-testid="invoice-stamp"
              className="mt-2 inline-block rounded border-2 px-2.5 py-0.5 text-xs font-bold uppercase tracking-[0.12em]"
              style={{
                color: STAMP_COLOUR[stamp.tone],
                borderColor: STAMP_COLOUR[stamp.tone],
                ...EXACT,
              }}
            >
              {stamp.label}
            </p>
          </div>
          <dl className="w-[260px] shrink-0 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[12px]">
            <MetaRow label="Invoice no." value={invoice.invoiceNumber} />
            <MetaRow
              label="Invoice date"
              value={formatDate(invoice.invoiceDate)}
            />
            {invoice.dueDate ? (
              <MetaRow label="Due date" value={formatDate(invoice.dueDate)} />
            ) : null}
            <MetaRow label="Order no." value={orderNumber ?? "—"} />
            {invoice.tax > 0 && salesTaxNumber?.trim() ? (
              <MetaRow label="STRN" value={salesTaxNumber.trim()} />
            ) : null}
          </dl>
        </div>

        {/* Who it is for */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-md border border-[#d1d5db] px-3 py-2.5">
            <Label>Bill to</Label>
            <p className="mt-1 text-[15px] font-semibold">
              {customer?.name ?? "Customer"}
            </p>
            {customer?.phone ? (
              <p className="text-[#374151]">{customer.phone}</p>
            ) : null}
            {customer?.address ? (
              <p className="text-[#374151]">{customer.address}</p>
            ) : null}
            {customer?.customerCode ? (
              <p className="text-[12px] text-[#6b7280]">
                Customer no. {customer.customerCode}
              </p>
            ) : null}
          </div>
          <div
            className="flex flex-col justify-center rounded-md px-4 py-2.5 text-right"
            style={{ backgroundColor: "#f3f4f6", ...EXACT }}
          >
            <Label>{owed ? "Balance due" : "Amount"}</Label>
            <p
              className="mt-1 font-heading text-[26px] font-bold tabular-nums"
              style={{ color: ink }}
            >
              {formatCurrency(owed ? invoice.balance : invoice.grandTotal)}
            </p>
            {owed && invoice.dueDate ? (
              <p className="text-[12px] text-[#374151]">
                Please pay by {formatDate(invoice.dueDate)}
              </p>
            ) : null}
          </div>
        </div>

        {/* The charges */}
        <table
          className="mt-4 w-full border-collapse text-[12.5px]"
          style={{ tableLayout: "fixed" }}
        >
          <colgroup>
            <col style={{ width: 34 }} />
            <col />
            <col style={{ width: 52 }} />
            {hasDays ? <col style={{ width: 46 }} /> : null}
            <col style={{ width: 96 }} />
            <col style={{ width: 110 }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: ink, color: "#ffffff", ...EXACT }}>
              <th className="px-2 py-2 text-left font-semibold" scope="col">
                #
              </th>
              <th className="px-2 py-2 text-left font-semibold" scope="col">
                Description
              </th>
              <th className="px-2 py-2 text-right font-semibold" scope="col">
                Qty
              </th>
              {hasDays ? (
                <th className="px-2 py-2 text-right font-semibold" scope="col">
                  Days
                </th>
              ) : null}
              <th className="px-2 py-2 text-right font-semibold" scope="col">
                Rate
              </th>
              <th className="px-2 py-2 text-right font-semibold" scope="col">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr
                key={line.id}
                className="border-b border-[#e5e7eb] align-top"
                style={
                  index % 2 === 1
                    ? { backgroundColor: "#f9fafb", ...EXACT }
                    : undefined
                }
              >
                <td className="px-2 py-1.5 tabular-nums text-[#6b7280]">
                  {index + 1}
                </td>
                <td className="px-2 py-1.5">
                  <p className="font-medium">{line.description}</p>
                  {line.kind ? (
                    <p className="text-[11px] text-[#6b7280]">{line.kind}</p>
                  ) : null}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {formatNumber(line.quantity)}
                </td>
                {hasDays ? (
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {line.days ?? ""}
                  </td>
                ) : null}
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {line.rate === null ? "—" : amount(line.rate)}
                </td>
                <td className="px-2 py-1.5 text-right font-medium tabular-nums">
                  {line.amount === null ? "—" : amount(line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Words, how to pay, the totals and the signatures stay together. */}
        <div style={{ breakInside: "avoid" }}>
          <div className="mt-4 grid grid-cols-[1fr_270px] gap-6">
            <div className="space-y-3">
              <div>
                <Label>Amount in words</Label>
                <p data-testid="amount-in-words" className="mt-0.5 font-medium">
                  {amountInWords(
                    invoice.grandTotal,
                    getActiveLocaleConfig().currency,
                  )}
                </p>
              </div>
              {bankDetails?.trim() && owed ? (
                <div>
                  <Label>How to pay</Label>
                  <p className="mt-0.5 whitespace-pre-line text-[#374151]">
                    {bankDetails}
                  </p>
                </div>
              ) : null}
              {invoice.notes ? (
                <div>
                  <Label>Notes</Label>
                  <p className="mt-0.5 text-[#374151]">{invoice.notes}</p>
                </div>
              ) : null}
            </div>
            <dl className="text-[12.5px]">
              <MetaRow label="Subtotal" value={amount(invoice.subtotal)} />
              {invoice.discount > 0 ? (
                <MetaRow
                  label="Discount"
                  value={`−${amount(invoice.discount)}`}
                />
              ) : null}
              {invoice.tax > 0 ? (
                <MetaRow label="Tax" value={amount(invoice.tax)} />
              ) : null}
              <div
                className="mt-1 flex justify-between gap-4 rounded px-2 py-1.5 text-[14px] font-bold"
                style={{ backgroundColor: ink, color: "#ffffff", ...EXACT }}
              >
                <dt>Total</dt>
                <dd className="tabular-nums">
                  {formatCurrency(invoice.grandTotal)}
                </dd>
              </div>
              <MetaRow label="Paid" value={amount(invoice.paidAmount)} />
              <div className="flex justify-between gap-4 border-t border-[#111827] pt-1 font-bold">
                <dt>Balance due</dt>
                <dd className="tabular-nums">
                  {formatCurrency(
                    invoice.status === "VOID" ? 0 : invoice.balance,
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Signatures */}
          <div className="mt-8 grid grid-cols-2 gap-16 text-[12px]">
            <div className="border-t border-[#9ca3af] pt-1 text-center text-[#374151]">
              Received by (customer)
            </div>
            <div className="border-t border-[#9ca3af] pt-1 text-center text-[#374151]">
              For {letterheadCompany.name || "the business"}
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] text-[#6b7280]">
            {printout.footerText ? "" : "Thank you for your business. "}This is
            a computer-made invoice.
          </p>
        </div>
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
  const logoUrl =
    assetUrl(branding.assets.logoLight) ??
    (letterheadCompany.legacyLogoUrl || null);

  return (
    <RentalInvoiceBillView
      {...props}
      printout={branding.printout}
      primaryColor={branding.look.primaryColor}
      company={letterheadCompany}
      logoUrl={logoUrl}
      bankDetails={company?.bankDetails}
      salesTaxNumber={company?.strn}
    />
  );
}
