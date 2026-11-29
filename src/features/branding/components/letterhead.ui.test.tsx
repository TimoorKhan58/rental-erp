import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_LOOK, DEFAULT_PRINTOUT } from "@/lib/branding/branding.constants";
import { resolveLetterheadCompany } from "@/lib/branding/letterhead";

import { BrandPreview } from "./brand-preview";
import { Letterhead, PrintFooter, SellerLine } from "./letterhead";

const company = resolveLetterheadCompany({
  businessName: "MT Service",
  address: "Main Rd",
  city: "Peshawar",
  phone: "0300 1234567",
  email: "hello@mt.pk",
  ntn: "1234567-8",
});

describe("Letterhead", () => {
  it("shows the logo, name and the chosen details", () => {
    render(
      <Letterhead printout={DEFAULT_PRINTOUT} primaryColor={null} company={company} logoUrl="/logo.png" />,
    );
    expect(screen.getByText("MT Service")).toBeTruthy();
    expect(screen.getByText("Main Rd, Peshawar")).toBeTruthy();
    expect(screen.getByText("NTN 1234567-8")).toBeTruthy();
    expect(document.querySelector("img")?.getAttribute("src")).toBe("/logo.png");
  });

  it("falls back to the company name when the logo cannot load", () => {
    render(
      <Letterhead printout={DEFAULT_PRINTOUT} primaryColor={null} company={company} logoUrl="/missing.png" />,
    );
    fireEvent.error(document.querySelector("img")!);
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByText("MT Service")).toBeTruthy();
  });

  it("hides the details that are switched off and follows the alignment", () => {
    render(
      <Letterhead
        printout={{ ...DEFAULT_PRINTOUT, showAddress: false, showContact: false, logoAlign: "right" }}
        primaryColor={null}
        company={company}
        logoUrl={null}
      />,
    );
    expect(screen.queryByText("Main Rd, Peshawar")).toBeNull();
    expect(screen.queryByText(/0300/)).toBeNull();
    expect(screen.getByTestId("letterhead").dataset.align).toBe("right");
  });

  it("uses a coloured band in the print-safe main colour", () => {
    render(
      <Letterhead
        printout={{ ...DEFAULT_PRINTOUT, ruleStyle: "band", inkMode: "branded" }}
        primaryColor="#1e3a8a"
        company={company}
        logoUrl={null}
      />,
    );
    expect(screen.getByTestId("letterhead").style.borderBottom).toContain("6px solid");
  });
});

describe("required details and footer", () => {
  it("still prints the tax number when the letterhead hides it", () => {
    render(<SellerLine printout={{ ...DEFAULT_PRINTOUT, showTaxId: false }} company={company} />);
    expect(screen.getByTestId("seller-line").textContent).toBe("NTN 1234567-8");
  });

  it("does not repeat the tax number when the letterhead shows it", () => {
    render(<SellerLine printout={DEFAULT_PRINTOUT} company={company} />);
    expect(screen.queryByTestId("seller-line")).toBeNull();
  });

  it("prints the footer text with its alignment, and nothing when empty", () => {
    const { rerender } = render(
      <PrintFooter printout={{ ...DEFAULT_PRINTOUT, footerText: "Thank you", footerAlign: "right" }} primaryColor={null} />,
    );
    expect(screen.getByTestId("print-footer").style.textAlign).toBe("right");
    rerender(<PrintFooter printout={DEFAULT_PRINTOUT} primaryColor={null} />);
    expect(screen.queryByTestId("print-footer")).toBeNull();
  });
});

describe("BrandPreview", () => {
  const assets = { logoLight: "11111111-1111-4111-8111-111111111111", logoDark: null, icon: null };

  it("uses the main logo on dark screens when there is no dark logo", () => {
    render(<BrandPreview look={DEFAULT_LOOK} assets={assets} companyName="MT Service" mode="dark" />);
    expect(document.querySelector("img")?.getAttribute("src")).toContain(assets.logoLight);
    expect(screen.getByTestId("brand-preview").className).toContain("dark");
  });

  it("shows the company name when no logo was uploaded", () => {
    render(
      <BrandPreview
        look={DEFAULT_LOOK}
        assets={{ logoLight: null, logoDark: null, icon: null }}
        companyName="MT Service"
        mode="light"
      />,
    );
    expect(screen.getByText("MT Service")).toBeTruthy();
  });

  it("applies the draft colour to the preview only", () => {
    render(
      <BrandPreview
        look={{ ...DEFAULT_LOOK, primaryColor: "#0f766e" }}
        assets={assets}
        companyName="MT Service"
        mode="light"
      />,
    );
    expect(screen.getByTestId("brand-preview").style.getPropertyValue("--primary")).toBe("#0f766e");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");
  });
});
