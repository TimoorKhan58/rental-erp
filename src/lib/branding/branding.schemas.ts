import { z } from "zod";

import {
  ALIGNMENTS,
  APPEARANCES,
  CORNER_STYLES,
  DEFAULT_BRANDING,
  DEFAULT_LOOK,
  DEFAULT_PRINTOUT,
  FONT_KEYS,
  INK_MODES,
  LETTERHEAD_PRESETS,
  RULE_STYLES,
  SIZES,
  THEME_PRESET_KEYS,
  type BrandingSettings,
} from "./branding.constants";
import { HEX_COLOR } from "./colors";

const HexOrNull = z
  .string()
  .regex(HEX_COLOR, "Use a colour like #1b3a4b")
  .transform((value) => value.toLowerCase())
  .nullable();

const AssetId = z.string().uuid().nullable();

export const LookSettingsSchema = z.object({
  themePreset: z.enum(THEME_PRESET_KEYS),
  primaryColor: HexOrNull,
  sidebarColor: HexOrNull,
  fontKey: z.enum(FONT_KEYS),
  cornerStyle: z.enum(CORNER_STYLES),
  sidebarLogoSize: z.enum(SIZES),
  defaultAppearance: z.enum(APPEARANCES),
});

export const PrintoutSettingsSchema = z.object({
  letterheadPreset: z.enum(LETTERHEAD_PRESETS),
  showLogo: z.boolean(),
  logoAlign: z.enum(ALIGNMENTS),
  logoSize: z.enum(SIZES),
  nameSize: z.enum(SIZES),
  ruleStyle: z.enum(RULE_STYLES),
  tagline: z.string().trim().max(120),
  showAddress: z.boolean(),
  showContact: z.boolean(),
  showTaxId: z.boolean(),
  inkMode: z.enum(INK_MODES),
  stationeryMode: z.boolean(),
  stationeryTopMm: z.number().int().min(20).max(80),
  footerText: z.string().trim().max(300),
  footerAlign: z.enum(ALIGNMENTS),
});

export const SaveBrandingSchema = z.object({
  look: LookSettingsSchema,
  printout: PrintoutSettingsSchema,
  assets: z.object({
    logoLight: AssetId,
    logoDark: AssetId,
    icon: AssetId,
  }),
});

export type SaveBrandingInput = z.infer<typeof SaveBrandingSchema>;

/** Reads whatever is stored, falling back to the default for anything invalid. */
export function coerceBranding(raw: Partial<Record<string, unknown>> | null): BrandingSettings {
  if (raw === null) {
    return DEFAULT_BRANDING;
  }
  const look = LookSettingsSchema.safeParse({ ...DEFAULT_LOOK, ...pick(raw, Object.keys(DEFAULT_LOOK)) });
  const printout = PrintoutSettingsSchema.safeParse({
    ...DEFAULT_PRINTOUT,
    ...pick(raw, Object.keys(DEFAULT_PRINTOUT)),
  });
  return {
    look: look.success ? look.data : DEFAULT_LOOK,
    printout: printout.success ? printout.data : DEFAULT_PRINTOUT,
    assets: {
      logoLight: typeof raw.logoLightAssetId === "string" ? raw.logoLightAssetId : null,
      logoDark: typeof raw.logoDarkAssetId === "string" ? raw.logoDarkAssetId : null,
      icon: typeof raw.iconAssetId === "string" ? raw.iconAssetId : null,
    },
  };
}

function pick(source: Partial<Record<string, unknown>>, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) {
      out[key] = source[key];
    } else if (key === "primaryColor" || key === "sidebarColor") {
      out[key] = null;
    }
  }
  return out;
}
