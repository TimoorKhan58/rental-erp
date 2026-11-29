"use client";

import { BrandLogo } from "@/components/shared/brand-logo";
import { assetUrl } from "@/lib/branding/branding.constants";
import { cn } from "@/lib/utils";

import { useBranding } from "../use-branding";

/**
 * The logo at the top of the sidebar: the business's own logo when it set
 * one (with a separate one for dark screens), otherwise the RentCore logo.
 */
export function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  const { branding } = useBranding();
  const light = assetUrl(branding.assets.logoLight);
  const dark = assetUrl(branding.assets.logoDark);
  const icon = assetUrl(branding.assets.icon);
  const customSidebar = branding.look.sidebarColor !== null;
  const textClass = customSidebar ? "[&_p]:!text-sidebar-foreground" : undefined;

  if (!light && !icon) {
    return <BrandLogo size={collapsed ? "icon" : "sm"} showTagline={!collapsed} className={textClass} />;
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
