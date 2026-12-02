import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SAMPLE_CUSTOMER, SAMPLE_INVOICE } from "@/features/branding/sample-invoice";
import { DEFAULT_PRINTOUT } from "@/lib/branding/branding.constants";
import { resolveLetterheadCompany } from "@/lib/branding/letterhead";
import { resetActiveLocaleConfig, setActiveLocaleConfig } from "@/lib/i18n/locale-config";

import { RentalInvoiceBillView } from "./rental-invoice-print-bill";
import { RentalInvoiceReceiptView } from "./rental-invoice-receipt";

const company = resolveLetterheadCompany({
  businessName: "MT Service",
  address: "Main Rd",
  city: "Peshawar",
  phone: "0300 1234567",
  ntn: "1234567-8",
});

const a4 = (overrides: Partial<typeof SAMPLE_INVOICE> = {}, salesTaxNumber?: string) =>
  render(
    <RentalInvoiceBillView
      invoice={{ ...SAMPLE_INVOICE, ...overrides }}
      customer={SAMPLE_CUSTOMER}
      orderNumber="RO-00012"
      printout={DEFAULT_PRINTOUT}
      primaryColor={null}
      company={company}
      logoUrl={null}
      bankDetails="HBL 0123"
      salesTaxNumber={salesTaxNumber}
    />,
  );

describe("printed invoice (A4)", () => {
  beforeEach(() => setActiveLocaleConfig({ currency: "PKR", locale: "en-PK" }));
  afterEach(() => resetActiveLocaleConfig());

  it("shows the invoice details, a numbered item list, the amount in words and signatures", () => {
    a4();
    const page = screen.getByTestId("invoice-a4");
    expect(within(page).getByRole("heading", { name: "Invoice" })).toBeTruthy();
    expect(within(page).getByText("INV-SAMPLE-0001")).toBeTruthy();
    expect(within(page).getByText("RO-00012")).toBeTruthy();
    expect(within(page).getAllByRole("row").length).toBe(SAMPLE_INVOICE.items.length + 1);
    expect(screen.getByTestId("amount-in-words").textContent).toBe(
      "Rupees One Lakh Fifteen Thousand Only",
    );
    expect(within(page).getByText("Received by (customer)")).toBeTruthy();
    expect(within(page).getByText("For MT Service")).toBeTruthy();
    // Something is still owed, so it says so and how to pay.
    expect(screen.getByTestId("invoice-stamp").textContent).toBe("Part paid");
    expect(within(page).getByText("HBL 0123")).toBeTruthy();
  });

  it("is a sales tax invoice only with tax and a sales tax number", () => {
    a4({ tax: 500 }, "STRN-1");
    expect(screen.getByRole("heading", { name: "Sales tax invoice" })).toBeTruthy();
  });

  it("says paid and leaves out how to pay once settled", () => {
    a4({ status: "PAID", paidAmount: 115000, balance: 0 });
    expect(screen.getByTestId("invoice-stamp").textContent).toBe("Paid");
    expect(screen.queryByText("HBL 0123")).toBeNull();
  });
});

describe("printed receipt (80 mm)", () => {
  it("lists each charge with quantity, rate and amount, then the totals", () => {
    render(
      <RentalInvoiceReceiptView
        invoice={SAMPLE_INVOICE}
        customer={SAMPLE_CUSTOMER}
        orderNumber="RO-00012"
        company={company}
      />,
    );
    const slip = screen.getByTestId("invoice-receipt");
    expect(within(slip).getByText("MT Service")).toBeTruthy();
    expect(within(slip).getByText("NTN 1234567-8")).toBeTruthy();
    expect(within(slip).getByText(/1 x 20,000\.00 x 3d/)).toBeTruthy();
    expect(within(slip).getByText("BALANCE")).toBeTruthy();
    expect(within(slip).getByText("*** Part paid ***")).toBeTruthy();
  });
});
