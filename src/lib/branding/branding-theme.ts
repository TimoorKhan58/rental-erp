import {
  contrastRatio,
  ensureContrast,
  isHexColor,
  mix,
  readableForeground,
} from "./colors";
import {
  CORNER_RADIUS,
  FONTS,
  SIDEBAR_LOGO_HEIGHT,
  type LookSettings,
} from "./branding.constants";

export type ThemeMode = "light" | "dark";

const PAGE_BACKGROUND: Record<ThemeMode, string> = { light: "#f6f8f9", dark: "#0f1419" };
/** Cards on dark screens: lighter than the page, so links on them are the harder case. */
const DARK_CARD = "#161e28";

/**
 * Nudges a mid-tone colour (lighter on dark screens, darker on light ones)
 * until its button text reads at 4.5:1 or better.
 */
function readableButton(color: string, mode: ThemeMode): string {
  let fill = color;
  const towards = mode === "dark" ? "#ffffff" : "#000000";
  for (let step = 0; step < 20 && contrastRatio(fill, readableForeground(fill)) < 4.5; step += 1) {
    fill = mix(fill, towards, 0.05);
  }
  return fill;
}

/**
 * The CSS variables a business's look sets, for one mode. Only what the
 * business changed is returned, so an untouched business keeps today's theme.
 */
export function brandingCssVariables(look: LookSettings, mode: ThemeMode): Record<string, string> {
  const vars: Record<string, string> = {};

  if (look.cornerStyle !== "standard") {
    vars["--radius"] = CORNER_RADIUS[look.cornerStyle];
  }

  const stack = FONTS[look.fontKey].stack;
  if (stack) {
    vars["--font-sans"] = stack;
  }

  vars["--rc-sidebar-logo-height"] = `${SIDEBAR_LOGO_HEIGHT[look.sidebarLogoSize]}px`;

  if (isHexColor(look.primaryColor)) {
    // Buttons keep the chosen colour on light screens. On dark screens a dark
    // colour would vanish, so it is lightened just enough to be seen.
    const fill = readableButton(
      mode === "dark"
        ? ensureContrast(look.primaryColor, DARK_CARD, 4.5, "lighten")
        : look.primaryColor,
      mode,
    );
    const ring = ensureContrast(
      fill,
      PAGE_BACKGROUND[mode],
      3,
      mode === "dark" ? "lighten" : "darken",
    );
    vars["--primary"] = fill;
    vars["--primary-foreground"] = readableForeground(fill);
    vars["--primary-hover"] = mix(fill, mode === "dark" ? "#ffffff" : "#000000", 0.15);
    vars["--primary-active"] = mix(fill, mode === "dark" ? "#ffffff" : "#000000", 0.28);
    vars["--ring"] = ring;
  }

  if (isHexColor(look.sidebarColor)) {
    const sidebar = look.sidebarColor;
    const text = readableForeground(sidebar);
    vars["--sidebar"] = sidebar;
    vars["--sidebar-foreground"] = text;
    vars["--sidebar-border"] = mix(sidebar, text, 0.16);
    vars["--sidebar-accent"] = mix(sidebar, text, 0.1);
    vars["--sidebar-accent-foreground"] = text;
    vars["--sidebar-primary"] = text;
    vars["--sidebar-primary-foreground"] = sidebar;
    vars["--sidebar-ring"] = text;
  } else if (isHexColor(look.primaryColor)) {
    // Light sidebar with the business's colour for the active item.
    const accentBase = mode === "dark" ? "#161e28" : "#ffffff";
    vars["--sidebar-primary"] = vars["--primary"] ?? look.primaryColor;
    vars["--sidebar-primary-foreground"] = vars["--primary-foreground"] ?? "#ffffff";
    vars["--sidebar-accent"] = mix(accentBase, vars["--primary"] ?? look.primaryColor, 0.1);
    vars["--sidebar-accent-foreground"] = vars["--primary"] ?? look.primaryColor;
    vars["--sidebar-ring"] = vars["--ring"] ?? look.primaryColor;
  }

  return vars;
}

function block(selector: string, vars: Record<string, string>): string {
  const body = Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
  return `${selector}{${body}}`;
}

/** CSS for the whole app, rendered on the server so the first paint is right. */
export function buildBrandingCss(look: LookSettings): string {
  // html:root / html.dark outrank the plain :root / .dark rules in globals.css.
  return `${block("html:root", brandingCssVariables(look, "light"))}\n${block(
    "html.dark",
    brandingCssVariables(look, "dark"),
  )}`;
}

/** The checks shown beside a colour picker. */
export function describeColorReadability(color: string): {
  onWhite: number;
  buttonText: string;
  buttonTextContrast: number;
} {
  const buttonText = readableForeground(color);
  return {
    onWhite: contrastRatio(color, "#ffffff"),
    buttonText,
    buttonTextContrast: contrastRatio(color, buttonText),
  };
}
