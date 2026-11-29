"use client";

import { useState, type CSSProperties } from "react";

import type { Alignment, PrintoutSettings, RuleStyle } from "@/lib/branding/branding.constants";
import {
  FOOTER_RESERVE_MM,
  LOGO_HEIGHT_PX,
  NAME_SIZE_PX,
  printInk,
  requiredSellerLine,
  type LetterheadCompany,
} from "@/lib/branding/letterhead";

type LetterheadProps = {
  printout: PrintoutSettings;
  primaryColor: string | null;
  company: LetterheadCompany;
  /** Light-background logo (white paper), already a usable web address. */
  logoUrl: string | null;
};

const TEXT_ALIGN: Record<Alignment, CSSProperties["textAlign"]> = {
  left: "left",
  centre: "center",
  right: "right",
};

function ruleStyle(rule: RuleStyle, ink: string): CSSProperties {
  switch (rule) {
    case "band":
      return { borderBottom: `6px solid ${ink}` };
    case "thin":
      return { borderBottom: `1px solid ${ink}` };
    case "double":
      return { borderBottom: `4px double ${ink}` };
    default:
      return {};
  }
}

/**
 * The top of a printed document. The settings preview and the real printed
 * bill both draw this same component.
 */
export function Letterhead({ printout, primaryColor, company, logoUrl }: LetterheadProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const ink = printInk(printout, primaryColor);
  const showLogo = printout.showLogo && logoUrl !== null && !logoFailed;
  const details = [
    printout.showAddress ? company.place : "",
    printout.showContact ? company.contact : "",
    printout.showTaxId && company.taxId ? `NTN ${company.taxId}` : "",
  ].filter(Boolean);

  if (company.name === "" && !showLogo) {
    return null;
  }

  const logo = showLogo ? (
    // eslint-disable-next-line @next/next/no-img-element -- printed page; the image is served by the app
    <img
      src={logoUrl}
      alt=""
      onError={() => setLogoFailed(true)}
      style={{ height: LOGO_HEIGHT_PX[printout.logoSize], width: "auto", maxWidth: "45%", objectFit: "contain" }}
    />
  ) : null;

  const text = (
    <div style={{ textAlign: TEXT_ALIGN[printout.logoAlign] }}>
      {company.name ? (
        <p
          className="font-heading font-semibold"
          style={{ fontSize: NAME_SIZE_PX[printout.nameSize], color: ink, lineHeight: 1.2, margin: 0 }}
        >
          {company.name}
        </p>
      ) : null}
      {printout.tagline ? (
        <p style={{ margin: "2px 0 0", fontSize: 12, color: ink === "#000000" ? "#374151" : ink }}>
          {printout.tagline}
        </p>
      ) : null}
      {details.map((line) => (
        <p key={line} style={{ margin: "2px 0 0", fontSize: 13, color: "#4b5563" }}>
          {line}
        </p>
      ))}
    </div>
  );

  const centred = printout.logoAlign === "centre";

  return (
    <div
      data-testid="letterhead"
      data-align={printout.logoAlign}
      style={{
        display: "flex",
        flexDirection: centred ? "column" : printout.logoAlign === "right" ? "row-reverse" : "row",
        alignItems: centred ? "center" : "center",
        justifyContent: centred ? "center" : "flex-start",
        gap: 16,
        paddingBottom: 14,
        marginBottom: 20,
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
        ...ruleStyle(printout.ruleStyle, ink),
      }}
    >
      {logo}
      {text}
    </div>
  );
}

/** Empty space for paper that already has the letterhead printed on it. */
export function StationerySpace({ topMm }: { topMm: number }) {
  return (
    <div
      data-testid="stationery-space"
      aria-hidden="true"
      style={{ height: `${topMm}mm` }}
      className="mb-5 flex items-center justify-center rounded border border-dashed border-border text-xs text-muted-foreground print:border-transparent print:text-transparent"
    >
      Space for your preprinted letterhead
    </div>
  );
}

export function SellerLine({
  printout,
  company,
}: {
  printout: PrintoutSettings;
  company: LetterheadCompany;
}) {
  const line = requiredSellerLine(printout, company);
  return line ? (
    <p data-testid="seller-line" className="mb-3 text-sm text-muted-foreground">
      {line}
    </p>
  ) : null;
}

/** Reserves room at the foot of every printed page so text never runs under the footer. */
export function PrintPageFrame({ withFooter, children }: { withFooter: boolean; children: React.ReactNode }) {
  if (!withFooter) {
    return <>{children}</>;
  }
  return (
    <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
      <tbody>
        <tr>
          <td className="p-0 align-top">{children}</td>
        </tr>
      </tbody>
      <tfoot className="rc-page-reserve hidden print:table-footer-group">
        <tr>
          <td className="p-0">
            <div style={{ height: `${FOOTER_RESERVE_MM}mm` }} />
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Footer text: below the bill on screen, at the bottom of every page when printed. */
export function PrintFooter({
  printout,
  primaryColor,
}: {
  printout: PrintoutSettings;
  primaryColor: string | null;
}) {
  if (!printout.footerText) {
    return null;
  }
  const ink = printInk(printout, primaryColor);
  return (
    <div
      data-testid="print-footer"
      className="print-footer mt-6 text-xs print:fixed print:inset-x-0 print:bottom-0 print:mt-0 print:bg-white"
      style={{
        textAlign: TEXT_ALIGN[printout.footerAlign],
        borderTop: `1px solid ${ink}`,
        paddingTop: 6,
        color: "#374151",
        whiteSpace: "pre-line",
        maxHeight: `${FOOTER_RESERVE_MM - 2}mm`,
        overflow: "hidden",
      }}
    >
      {printout.footerText}
    </div>
  );
}
