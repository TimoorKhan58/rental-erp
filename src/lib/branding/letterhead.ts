import { DEFAULT_PRIMARY, type PrintoutSettings, type Size } from "./branding.constants";
import { isHexColor, printSafeColor } from "./colors";

/** The business details a letterhead can show, as stored in company settings. */
export type LetterheadCompanyInput = {
  businessName?: string | null;
  companyName?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  ntn?: string | null;
  logoUrl?: string | null;
} | null | undefined;

export type LetterheadCompany = {
  name: string;
  place: string;
  contact: string;
  taxId: string;
  /** A web address from the company profile, used when no logo was uploaded. */
  legacyLogoUrl: string;
};

const clean = (value: string | null | undefined): string => value?.trim() ?? "";

/** Same rules the printed bill always used: business name wins over company name. */
export function resolveLetterheadCompany(company: LetterheadCompanyInput): LetterheadCompany {
  return {
    name: clean(company?.businessName) || clean(company?.companyName),
    place: [clean(company?.address), clean(company?.city)].filter(Boolean).join(", "),
    contact: [clean(company?.phone), clean(company?.email)].filter(Boolean).join(" · "),
    taxId: clean(company?.ntn),
    legacyLogoUrl: clean(company?.logoUrl),
  };
}

export const LOGO_HEIGHT_PX: Record<Size, number> = { small: 40, medium: 56, large: 80 };
export const NAME_SIZE_PX: Record<Size, number> = { small: 16, medium: 20, large: 28 };

/** Space kept at the bottom of every page for the footer. */
export const FOOTER_RESERVE_MM = 16;

/** The colour used for names and rules on paper. */
export function printInk(printout: Pick<PrintoutSettings, "inkMode">, primary: string | null): string {
  if (printout.inkMode === "black") {
    return "#000000";
  }
  return printSafeColor(isHexColor(primary) ? primary : DEFAULT_PRIMARY);
}

/**
 * Business details a document must carry even when the decorative letterhead
 * hides them (or the paper is preprinted): the tax number.
 */
export function requiredSellerLine(
  printout: Pick<PrintoutSettings, "showTaxId" | "stationeryMode">,
  company: LetterheadCompany,
): string | null {
  if (company.taxId === "") {
    return null;
  }
  return printout.showTaxId && !printout.stationeryMode ? null : `NTN ${company.taxId}`;
}
