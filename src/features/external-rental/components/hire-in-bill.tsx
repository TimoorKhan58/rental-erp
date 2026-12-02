"use client";

import type { CSSProperties } from "react";

import { Letterhead, PrintFooter, PrintPageFrame } from "@/features/branding/components/letterhead";
import { useBranding } from "@/features/branding/use-branding";
import { useCompanySettings } from "@/features/settings/hooks";
import { assetUrl, type PrintoutSettings } from "@/lib/branding/branding.constants";
import { getActiveLocaleConfig } from "@/lib/i18n/locale-config";
import {
  printInk,
  resolveLetterheadCompany,
  type LetterheadCompany,
} from "@/lib/branding/letterhead";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { amountInWords } from "@/lib/utils/amount-in-words";
import { describePriceRule } from "../hire-in-price";
import type { ExternalRentalResponse } from "../types";

type SupplierInfo = { name?: string | null; phone?: string | null; address?: string | null };

type HireInBillViewProps = {
  agreement: ExternalRentalResponse;
  supplier?: SupplierInfo | null;
  orderNumber?: string | null;
  productLabelById: Map<string, string>;
  printout: PrintoutSettings;
  primaryColor: string | null;
  company: LetterheadCompany;
  logoUrl: string | null;
  documentId?: string;
};

const EXACT: CSSProperties = { printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" };
const amount = (value: number) =>
  formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6b7280]">{children}</p>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-0.5">
      <dt className="text-[#6b7280]">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-[#111827]">{value}</dd>
    </div>
  );
}

/**
 * What the business owes a supplier for a hire-in, as a printable A4 bill:
 * the items received, how each was priced, the total, paid and balance.
 */
export function HireInBillView({
  agreement,
  supplier,
  orderNumber,
  productLabelById,
  printout,
  primaryColor,
  company,
  logoUrl,
  documentId = "hire-in-bill",
}: HireInBillViewProps) {
  const ink = printInk(printout, primaryColor);
  const pricing = agreement.pricing;
  const rule = pricing?.rule ?? "FIXED";
  const lineByItem = new Map(pricing?.lines.map((line) => [line.rentalOrderItemId, line]) ?? []);
  const lines = agreement.items.map((item) => {
    const basis = lineByItem.get(item.rentalOrderItemId);
    // Owed for what arrived; before anything arrives, for what was agreed.
    const quantity = item.quantityReceived || item.quantityConfirmed || item.quantityRequested;
    return {
      id: item.id,
      name: (productLabelById.get(item.productId) ?? "Item").replace(/^.*? — /, ""),
      quantity,
      days: rule === "FIXED" ? null : (basis?.days ?? null),
      rate: rule === "FIXED" ? item.unitCost : (basis?.rate ?? item.unitCost),
      unitCost: item.unitCost,
      total: Math.round(quantity * item.unitCost * 100) / 100,
    };
  });
  const total = lines.reduce((sum, line) => sum + line.total, 0);
  const balance = Math.max(0, Math.round((total - agreement.amountPaid) * 100) / 100);

  return (
    <div
      id={documentId}
      data-testid="hire-in-bill"
      className="rc-light rc-paper bg-white text-[13px] text-[#111827]"
    >
      <PrintPageFrame withFooter={printout.footerText !== ""}>
        <Letterhead printout={printout} primaryColor={primaryColor} company={company} logoUrl={logoUrl} />

        <div className="flex items-start justify-between gap-6">
          <div>
            <h1
              className="font-heading text-[26px] font-bold uppercase leading-none tracking-[0.06em]"
              style={{ color: ink }}
            >
              Hire-in bill
            </h1>
            <p className="mt-2 text-[12px] text-[#374151]">
              Items hired from the supplier for order {orderNumber ?? "—"}.
            </p>
          </div>
          <dl className="w-[260px] shrink-0 rounded-md border border-[#d1d5db] px-3 py-1.5 text-[12px]">
            <Row label="Hire-in no." value={agreement.agreementNumber} />
            <Row label="Hire period" value={`${formatDate(agreement.hireStartDate)} – ${formatDate(agreement.hireEndDate)}`} />
            <Row label="Order no." value={orderNumber ?? "—"} />
            <Row label="Date" value={formatDate(new Date())} />
          </dl>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-md border border-[#d1d5db] px-3 py-2.5">
            <Label>Supplier</Label>
            <p className="mt-1 text-[15px] font-semibold">{supplier?.name ?? "Supplier"}</p>
            {supplier?.phone ? <p className="text-[#374151]">{supplier.phone}</p> : null}
            {supplier?.address ? <p className="text-[#374151]">{supplier.address}</p> : null}
          </div>
          <div
            className="flex flex-col justify-center rounded-md px-4 py-2.5 text-right"
            style={{ backgroundColor: "#f3f4f6", ...EXACT }}
          >
            <Label>Price rule</Label>
            <p data-testid="hire-in-rule" className="mt-1 text-[15px] font-semibold" style={{ color: ink }}>
              {describePriceRule(pricing)}
            </p>
            <p className="text-[12px] text-[#374151]">
              {balance > 0 ? `Still to pay ${formatCurrency(balance)}` : "Fully paid"}
            </p>
          </div>
        </div>

        <table className="mt-4 w-full border-collapse text-[12.5px]" style={{ tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: 34 }} />
            <col />
            <col style={{ width: 56 }} />
            {rule === "FIXED" ? null : <col style={{ width: 46 }} />}
            <col style={{ width: 96 }} />
            {rule === "SHARE" ? <col style={{ width: 56 }} /> : null}
            <col style={{ width: 110 }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: ink, color: "#ffffff", ...EXACT }}>
              <th className="px-2 py-2 text-left font-semibold" scope="col">#</th>
              <th className="px-2 py-2 text-left font-semibold" scope="col">Item</th>
              <th className="px-2 py-2 text-right font-semibold" scope="col">Qty</th>
              {rule === "FIXED" ? null : (
                <th className="px-2 py-2 text-right font-semibold" scope="col">Days</th>
              )}
              <th className="px-2 py-2 text-right font-semibold" scope="col">
                {rule === "SHARE" ? "Customer rate" : "Rate"}
              </th>
              {rule === "SHARE" ? (
                <th className="px-2 py-2 text-right font-semibold" scope="col">Share</th>
              ) : null}
              <th className="px-2 py-2 text-right font-semibold" scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr
                key={line.id}
                className="border-b border-[#e5e7eb] align-top"
                style={index % 2 === 1 ? { backgroundColor: "#f9fafb", ...EXACT } : undefined}
              >
                <td className="px-2 py-1.5 tabular-nums text-[#6b7280]">{index + 1}</td>
                <td className="px-2 py-1.5 font-medium">{line.name}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{formatNumber(line.quantity)}</td>
                {rule === "FIXED" ? null : (
                  <td className="px-2 py-1.5 text-right tabular-nums">{line.days ?? ""}</td>
                )}
                <td className="px-2 py-1.5 text-right tabular-nums">{amount(line.rate)}</td>
                {rule === "SHARE" ? (
                  <td className="px-2 py-1.5 text-right tabular-nums">{pricing?.sharePercent ?? 0}%</td>
                ) : null}
                <td className="px-2 py-1.5 text-right font-medium tabular-nums">{amount(line.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ breakInside: "avoid" }}>
          <div className="mt-4 grid grid-cols-[1fr_270px] gap-6">
            <div className="space-y-3">
              <div>
                <Label>Amount in words</Label>
                <p className="mt-0.5 font-medium">
                  {amountInWords(total, getActiveLocaleConfig().currency)}
                </p>
              </div>
              {rule === "SHARE" ? (
                <p className="text-[12px] text-[#374151]">
                  Each amount is quantity × customer rate × days × {pricing?.sharePercent ?? 0}%.
                </p>
              ) : null}
              {agreement.remarks ? (
                <div>
                  <Label>Notes</Label>
                  <p className="mt-0.5 text-[#374151]">{agreement.remarks}</p>
                </div>
              ) : null}
            </div>
            <dl className="text-[12.5px]">
              <div
                className="flex justify-between gap-4 rounded px-2 py-1.5 text-[14px] font-bold"
                style={{ backgroundColor: ink, color: "#ffffff", ...EXACT }}
              >
                <dt>Total</dt>
                <dd className="tabular-nums">{formatCurrency(total)}</dd>
              </div>
              <Row label="Paid" value={amount(agreement.amountPaid)} />
              <div className="flex justify-between gap-4 border-t border-[#111827] pt-1 font-bold">
                <dt>Balance</dt>
                <dd className="tabular-nums">{formatCurrency(balance)}</dd>
              </div>
            </dl>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-16 text-[12px]">
            <div className="border-t border-[#9ca3af] pt-1 text-center text-[#374151]">
              Received by (supplier)
            </div>
            <div className="border-t border-[#9ca3af] pt-1 text-center text-[#374151]">
              For {company.name || "the business"}
            </div>
          </div>
        </div>
      </PrintPageFrame>
      <PrintFooter printout={printout} primaryColor={primaryColor} />
    </div>
  );
}

export function HireInBill(
  props: Omit<HireInBillViewProps, "printout" | "primaryColor" | "company" | "logoUrl">,
) {
  const { data: company } = useCompanySettings();
  const { branding } = useBranding();
  const letterheadCompany = resolveLetterheadCompany(company);
  return (
    <HireInBillView
      {...props}
      printout={branding.printout}
      primaryColor={branding.look.primaryColor}
      company={letterheadCompany}
      logoUrl={assetUrl(branding.assets.logoLight) ?? (letterheadCompany.legacyLogoUrl || null)}
    />
  );
}
