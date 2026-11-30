import { describe, expect, it } from "vitest";

import {
  DEFAULT_LOOK,
  DEFAULT_PRINTOUT,
  LETTERHEAD_PRESET_VALUES,
  THEME_PRESETS,
} from "./branding.constants";
import { coerceBranding, SaveBrandingSchema } from "./branding.schemas";
import { brandingCssVariables, buildBrandingCss } from "./branding-theme";
import { contrastRatio, printSafeColor, readableForeground } from "./colors";
import { printInk, requiredSellerLine, resolveLetterheadCompany } from "./letterhead";

describe("colours", () => {
  it("picks white text on dark colours and dark text on light ones", () => {
    expect(readableForeground("#1b3a4b")).toBe("#ffffff");
    expect(readableForeground("#fde047")).toBe("#111827");
  });

  it("makes every preset button text readable", () => {
    for (const preset of THEME_PRESETS) {
      if (preset.primaryColor) {
        const text = readableForeground(preset.primaryColor);
        expect(contrastRatio(preset.primaryColor, text)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("darkens a too-light colour for white paper", () => {
    const safe = printSafeColor("#facc15");
    expect(contrastRatio(safe, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(printSafeColor("#1b3a4b")).toBe("#1b3a4b");
  });
});

describe("branding theme", () => {
  it("changes nothing visible for a business that never set a look", () => {
    const light = brandingCssVariables(DEFAULT_LOOK, "light");
    expect(Object.keys(light)).toEqual(["--rc-sidebar-logo-height"]);
  });

  it("sets readable button text and a visible focus ring in both modes", () => {
    for (const mode of ["light", "dark"] as const) {
      const vars = brandingCssVariables({ ...DEFAULT_LOOK, primaryColor: "#facc15" }, mode);
      expect(contrastRatio(vars["--primary"]!, vars["--primary-foreground"]!)).toBeGreaterThanOrEqual(4.5);
      const page = mode === "dark" ? "#0f1419" : "#f6f8f9";
      expect(contrastRatio(vars["--ring"]!, page)).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps button text readable for every preset and mid-tone colour, in both modes", () => {
    const colours = [
      ...THEME_PRESETS.map((preset) => preset.primaryColor).filter((c): c is string => c !== null),
      "#0f766e",
      "#3b82f6",
      "#e11d48",
      "#808080",
      "#facc15",
    ];
    for (const colour of colours) {
      for (const mode of ["light", "dark"] as const) {
        const vars = brandingCssVariables({ ...DEFAULT_LOOK, primaryColor: colour }, mode);
        expect(contrastRatio(vars["--primary"]!, vars["--primary-foreground"]!)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("lightens a dark colour so it can be seen on dark screens", () => {
    const vars = brandingCssVariables({ ...DEFAULT_LOOK, primaryColor: "#1b3a4b" }, "dark");
    expect(contrastRatio(vars["--primary"]!, "#0f1419")).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps links readable on dark cards, not just on the darker page behind them", () => {
    const channel = ["00", "33", "66", "99", "cc", "ff"];
    for (const r of channel) {
      for (const g of channel) {
        for (const b of channel) {
          const primaryColor = `#${r}${g}${b}`;
          const vars = brandingCssVariables({ ...DEFAULT_LOOK, primaryColor }, "dark");
          const link = vars["--primary"];
          if (link === undefined) continue;
          expect(contrastRatio(link, "#161e28"), primaryColor).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("derives readable sidebar text for dark and light sidebars", () => {
    const dark = brandingCssVariables({ ...DEFAULT_LOOK, sidebarColor: "#1e1b4b" }, "light");
    expect(dark["--sidebar-foreground"]).toBe("#ffffff");
    const light = brandingCssVariables({ ...DEFAULT_LOOK, sidebarColor: "#ecfdf5" }, "light");
    expect(light["--sidebar-foreground"]).toBe("#111827");
  });

  it("maps corner styles and fonts, and outranks the default theme", () => {
    const css = buildBrandingCss({ ...DEFAULT_LOOK, cornerStyle: "rounded", fontKey: "serif" });
    expect(css).toContain("html:root{");
    expect(css).toContain("html.dark{");
    expect(css).toContain("--radius:1rem");
    expect(css).toContain("Georgia");
  });
});

describe("saving rules", () => {
  const valid = {
    look: DEFAULT_LOOK,
    printout: DEFAULT_PRINTOUT,
    assets: { logoLight: null, logoDark: null, icon: null },
  };

  it("accepts the defaults", () => {
    expect(SaveBrandingSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["a bad colour", { look: { ...DEFAULT_LOOK, primaryColor: "red" } }],
    ["a colour that could carry script", { look: { ...DEFAULT_LOOK, sidebarColor: "#fff;}</style>" } }],
    ["an unknown font", { look: { ...DEFAULT_LOOK, fontKey: "comic" } }],
    ["an unknown corner style", { look: { ...DEFAULT_LOOK, cornerStyle: "pointy" } }],
    ["an overlong footer", { printout: { ...DEFAULT_PRINTOUT, footerText: "x".repeat(301) } }],
    ["stationery space out of range", { printout: { ...DEFAULT_PRINTOUT, stationeryTopMm: 500 } }],
    ["a non-id asset", { assets: { logoLight: "../../etc/passwd", logoDark: null, icon: null } }],
  ])("refuses %s", (_name, patch) => {
    expect(SaveBrandingSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("lower-cases colours", () => {
    const parsed = SaveBrandingSchema.parse({ ...valid, look: { ...DEFAULT_LOOK, primaryColor: "#ABCDEF" } });
    expect(parsed.look.primaryColor).toBe("#abcdef");
  });

  it("falls back to defaults for missing or damaged stored values", () => {
    expect(coerceBranding(null).look).toEqual(DEFAULT_LOOK);
    const damaged = coerceBranding({ primaryColor: "not-a-colour", fontKey: "hanken" });
    expect(damaged.look).toEqual(DEFAULT_LOOK);
  });
});

describe("letterhead rules", () => {
  it("resolves business details the way the bill always did", () => {
    const company = resolveLetterheadCompany({
      businessName: " MT Service ",
      companyName: "Other",
      address: "Main Rd",
      city: "Peshawar",
      phone: "0300",
      email: "a@b.pk",
      ntn: "123-4",
    });
    expect(company).toMatchObject({
      name: "MT Service",
      place: "Main Rd, Peshawar",
      contact: "0300 · a@b.pk",
      taxId: "123-4",
    });
    expect(resolveLetterheadCompany({ companyName: "Only" }).name).toBe("Only");
  });

  it("still prints the tax number when the letterhead hides it or paper is preprinted", () => {
    const company = resolveLetterheadCompany({ businessName: "X", ntn: "999" });
    expect(requiredSellerLine({ showTaxId: true, stationeryMode: false }, company)).toBeNull();
    expect(requiredSellerLine({ showTaxId: false, stationeryMode: false }, company)).toBe("NTN 999");
    expect(requiredSellerLine({ showTaxId: true, stationeryMode: true }, company)).toBe("NTN 999");
  });

  it("uses black ink, or a print-safe version of the main colour", () => {
    expect(printInk({ inkMode: "black" }, "#1e3a8a")).toBe("#000000");
    expect(printInk({ inkMode: "branded" }, "#1e3a8a")).toBe("#1e3a8a");
    expect(contrastRatio(printInk({ inkMode: "branded" }, "#fde047"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("gives every preset a full set of choices", () => {
    expect(Object.keys(LETTERHEAD_PRESET_VALUES).sort()).toEqual(["centred", "classic", "minimal", "plain"]);
    expect(LETTERHEAD_PRESET_VALUES.plain.showLogo).toBe(false);
  });
});
