/** What a business can choose under Settings → Branding. */

export const DEFAULT_PRIMARY = "#1b3a4b";
export const DEFAULT_SIDEBAR = "#ffffff";

export const FONT_KEYS = ["hanken", "system", "humanist", "serif", "geometric"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

/** Only fonts that need no download: the app font and common system fonts. */
export const FONTS: Record<FontKey, { label: string; stack: string | null; note: string }> = {
  hanken: { label: "RentCore (Hanken Grotesk)", stack: null, note: "The standard RentCore font." },
  system: {
    label: "Clean system font",
    stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    note: "The font your device uses for its own screens.",
  },
  humanist: {
    label: "Friendly (Trebuchet)",
    stack: '"Trebuchet MS", "Segoe UI", "Gill Sans", Calibri, sans-serif',
    note: "Warm and easy to read.",
  },
  serif: {
    label: "Classic serif (Georgia)",
    stack: 'Georgia, Cambria, "Times New Roman", serif',
    note: "Traditional, like a printed ledger.",
  },
  geometric: {
    label: "Modern (Verdana)",
    stack: 'Verdana, "DejaVu Sans", Geneva, sans-serif',
    note: "Wide letters, very clear on small screens.",
  },
};

export const CORNER_STYLES = ["sharp", "standard", "rounded"] as const;
export type CornerStyle = (typeof CORNER_STYLES)[number];
export const CORNER_RADIUS: Record<CornerStyle, string> = {
  sharp: "0.125rem",
  standard: "0.625rem",
  rounded: "1rem",
};
export const CORNER_LABELS: Record<CornerStyle, string> = {
  sharp: "Sharp",
  standard: "Standard",
  rounded: "Rounded",
};

export const SIZES = ["small", "medium", "large"] as const;
export type Size = (typeof SIZES)[number];
export const SIZE_LABELS: Record<Size, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};
/** Sidebar logo height in px. */
export const SIDEBAR_LOGO_HEIGHT: Record<Size, number> = { small: 24, medium: 32, large: 44 };

export const APPEARANCES = ["light", "dark", "system"] as const;
export type Appearance = (typeof APPEARANCES)[number];
export const APPEARANCE_LABELS: Record<Appearance, string> = {
  light: "Light",
  dark: "Dark",
  system: "Follow device",
};

export const ALIGNMENTS = ["left", "centre", "right"] as const;
export type Alignment = (typeof ALIGNMENTS)[number];
export const ALIGNMENT_LABELS: Record<Alignment, string> = {
  left: "Left",
  centre: "Centre",
  right: "Right",
};

export const RULE_STYLES = ["band", "thin", "double", "none"] as const;
export type RuleStyle = (typeof RULE_STYLES)[number];
export const RULE_LABELS: Record<RuleStyle, string> = {
  band: "Coloured band",
  thin: "Thin line",
  double: "Double line",
  none: "No lines",
};

export const INK_MODES = ["branded", "black"] as const;
export type InkMode = (typeof INK_MODES)[number];

export const LETTERHEAD_PRESETS = ["classic", "centred", "minimal", "plain"] as const;
export type LetterheadPreset = (typeof LETTERHEAD_PRESETS)[number];
export const LETTERHEAD_PRESET_LABELS: Record<LetterheadPreset, string> = {
  classic: "Classic",
  centred: "Centred",
  minimal: "Minimal",
  plain: "Plain text",
};

export const THEME_PRESET_KEYS = ["rentcore", "marquee", "meadow", "terracotta", "midnight", "custom"] as const;
export type ThemePresetKey = (typeof THEME_PRESET_KEYS)[number];

export type ThemePreset = {
  key: Exclude<ThemePresetKey, "custom">;
  label: string;
  description: string;
  primaryColor: string | null;
  sidebarColor: string | null;
  fontKey: FontKey;
  cornerStyle: CornerStyle;
};

/** A preset sets several choices at once; each stays editable afterwards. */
export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    key: "rentcore",
    label: "RentCore",
    description: "The standard look.",
    primaryColor: null,
    sidebarColor: null,
    fontKey: "hanken",
    cornerStyle: "standard",
  },
  {
    key: "marquee",
    label: "Marquee",
    description: "Deep blue with serif touches.",
    primaryColor: "#1e3a8a",
    sidebarColor: "#eef2ff",
    fontKey: "serif",
    cornerStyle: "sharp",
  },
  {
    key: "meadow",
    label: "Meadow",
    description: "Fresh green, soft corners.",
    primaryColor: "#0f766e",
    sidebarColor: "#ecfdf5",
    fontKey: "humanist",
    cornerStyle: "rounded",
  },
  {
    key: "terracotta",
    label: "Terracotta",
    description: "Warm clay and sand.",
    primaryColor: "#9a3412",
    sidebarColor: "#fff7ed",
    fontKey: "system",
    cornerStyle: "standard",
  },
  {
    key: "midnight",
    label: "Midnight",
    description: "Dark sidebar, modern type.",
    primaryColor: "#4f46e5",
    sidebarColor: "#1e1b4b",
    fontKey: "geometric",
    cornerStyle: "rounded",
  },
];

export const SWATCHES = [
  "#1b3a4b",
  "#1e3a8a",
  "#4f46e5",
  "#0f766e",
  "#15803d",
  "#9a3412",
  "#9d174d",
  "#141414",
];

export const SIDEBAR_SWATCHES = [
  "#ffffff",
  "#eef2ff",
  "#ecfdf5",
  "#fff7ed",
  "#1b3a4b",
  "#1e1b4b",
  "#14532d",
  "#141414",
];

/** Everything under "Look & feel". */
export type LookSettings = {
  themePreset: ThemePresetKey;
  primaryColor: string | null;
  sidebarColor: string | null;
  fontKey: FontKey;
  cornerStyle: CornerStyle;
  sidebarLogoSize: Size;
  defaultAppearance: Appearance;
};

/** Everything under "Printouts". */
export type PrintoutSettings = {
  letterheadPreset: LetterheadPreset;
  showLogo: boolean;
  logoAlign: Alignment;
  logoSize: Size;
  nameSize: Size;
  ruleStyle: RuleStyle;
  tagline: string;
  showAddress: boolean;
  showContact: boolean;
  showTaxId: boolean;
  inkMode: InkMode;
  stationeryMode: boolean;
  stationeryTopMm: number;
  footerText: string;
  footerAlign: Alignment;
};

export type BrandingAssetSlot = "logoLight" | "logoDark" | "icon";

/** Asset ids (or null) for each slot. */
export type BrandingAssetIds = Record<BrandingAssetSlot, string | null>;

export type BrandingSettings = {
  look: LookSettings;
  printout: PrintoutSettings;
  assets: BrandingAssetIds;
};

export const DEFAULT_LOOK: LookSettings = {
  themePreset: "rentcore",
  primaryColor: null,
  sidebarColor: null,
  fontKey: "hanken",
  cornerStyle: "standard",
  sidebarLogoSize: "medium",
  defaultAppearance: "light",
};

/** Same as the printed bill looked before branding existed. */
export const DEFAULT_PRINTOUT: PrintoutSettings = {
  letterheadPreset: "classic",
  showLogo: true,
  logoAlign: "left",
  logoSize: "medium",
  nameSize: "medium",
  ruleStyle: "thin",
  tagline: "",
  showAddress: true,
  showContact: true,
  showTaxId: true,
  inkMode: "black",
  stationeryMode: false,
  stationeryTopMm: 40,
  footerText: "",
  footerAlign: "centre",
};

export const DEFAULT_ASSETS: BrandingAssetIds = { logoLight: null, logoDark: null, icon: null };

export const DEFAULT_BRANDING: BrandingSettings = {
  look: DEFAULT_LOOK,
  printout: DEFAULT_PRINTOUT,
  assets: DEFAULT_ASSETS,
};

type LetterheadShape = Pick<
  PrintoutSettings,
  "showLogo" | "logoAlign" | "logoSize" | "nameSize" | "ruleStyle"
>;

/** Each letterhead preset sets alignment, sizes and rules (all editable after). */
export const LETTERHEAD_PRESET_VALUES: Record<LetterheadPreset, LetterheadShape> = {
  classic: { showLogo: true, logoAlign: "left", logoSize: "medium", nameSize: "medium", ruleStyle: "thin" },
  centred: { showLogo: true, logoAlign: "centre", logoSize: "large", nameSize: "large", ruleStyle: "double" },
  minimal: { showLogo: true, logoAlign: "left", logoSize: "small", nameSize: "small", ruleStyle: "none" },
  plain: { showLogo: false, logoAlign: "left", logoSize: "small", nameSize: "large", ruleStyle: "thin" },
};

export const ASSET_RULES: Record<
  BrandingAssetSlot,
  { label: string; maxBytes: number; types: readonly string[]; help: string }
> = {
  logoLight: {
    label: "Main logo",
    maxBytes: 1024 * 1024,
    types: ["image/png", "image/jpeg", "image/webp"],
    help: "For light backgrounds and white paper. PNG, JPG or WebP, up to 1 MB.",
  },
  logoDark: {
    label: "Logo for dark backgrounds",
    maxBytes: 1024 * 1024,
    types: ["image/png", "image/jpeg", "image/webp"],
    help: "Optional. Used on dark screens. Falls back to the main logo.",
  },
  icon: {
    label: "Browser tab icon",
    maxBytes: 256 * 1024,
    types: ["image/png"],
    help: "Optional square PNG, 64 px or larger, up to 256 KB. Falls back to the main logo.",
  },
};

export const ASSET_SLOTS = ["logoLight", "logoDark", "icon"] as const satisfies readonly BrandingAssetSlot[];

/** The `kind` stored with an uploaded file. */
export const ASSET_KIND: Record<BrandingAssetSlot, "LOGO_LIGHT" | "LOGO_DARK" | "ICON"> = {
  logoLight: "LOGO_LIGHT",
  logoDark: "LOGO_DARK",
  icon: "ICON",
};

export function assetUrl(id: string | null | undefined): string | null {
  return id ? `/api/branding/assets/${id}` : null;
}
