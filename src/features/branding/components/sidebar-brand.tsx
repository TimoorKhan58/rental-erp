"use client";

import { BrandLogo, type BrandLogoTone } from "@/components/shared/brand-logo";
import { LOGO_COLORS } from "@/components/shared/brand-logo-paths";
import { assetUrl } from "@/lib/branding/branding.constants";
import { contrastRatio, isHexColor } from "@/lib/branding/colors";
import { cn } from "@/lib/utils";

import { useBranding } from "../use-branding";

/** The logo's colours stay readable on any sidebar this far from its navy. */
const MIN_NAVY_CONTRAST = 10;

/** A business's own sidebar colour stays the same in light and dark mode. */
export function sidebarLogoTone(sidebarColor: string | null): BrandLogoTone {
  if (!isHexColor(sidebarColor)) {
    return "auto";
  }
  return contrastRatio(sidebarColor, LOGO_COLORS.navy) >= MIN_NAVY_CONTRAST ? "onLight" : "mono";
}

/**
 * The logo at the top of the sidebar: the business's own logo when it set
 * one (with a separate one for dark screens), otherwise the RentCore logo.
 */
export function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  const { branding } = useBranding();
  const light = assetUrl(branding.assets.logoLight);
  const dark = assetUrl(branding.assets.logoDark);
  const icon = assetUrl(branding.assets.icon);

  if (!light && !icon) {
    return (
      <BrandLogo
        size={collapsed ? "icon" : "md"}
        tone={sidebarLogoTone(branding.look.sidebarColor)}
      />
    );
  }

  if (collapsed) {
    const square = icon ?? light;
    return (
      // eslint-disable-next-line @next/next/no-img-element -- the business's own uploaded logo
      <img src={square ?? undefined} alt="Company logo" className="size-8 rounded-md object-contain" />
    );
  }

  const height = { height: "var(--rc-sidebar-logo-height, 32px)" };
  return (
    <div className="flex min-w-0 items-center">
      {light ? (
        // eslint-disable-next-line @next/next/no-img-element -- the business's own uploaded logo
        <img
          src={light}
          alt="Company logo"
          style={height}
          className={cn("w-auto max-w-[9rem] object-contain", dark && "dark:hidden")}
        />
      ) : null}
      {dark ? (
        // eslint-disable-next-line @next/next/no-img-element -- the business's own uploaded logo
        <img
          src={dark}
          alt="Company logo"
          style={height}
          className="hidden w-auto max-w-[9rem] object-contain dark:block"
        />
      ) : null}
    </div>
  );
}
