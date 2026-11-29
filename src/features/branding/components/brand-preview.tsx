"use client";

import type { CSSProperties } from "react";
import { ClipboardListIcon, LayoutDashboardIcon, TruckIcon, WalletIcon } from "lucide-react";

import {
  assetUrl,
  DEFAULT_SIDEBAR,
  SIDEBAR_LOGO_HEIGHT,
  type BrandingAssetIds,
  type LookSettings,
} from "@/lib/branding/branding.constants";
import { brandingCssVariables, type ThemeMode } from "@/lib/branding/branding-theme";
import { FONTS } from "@/lib/branding/branding.constants";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Dashboard", icon: LayoutDashboardIcon },
  { label: "Rental orders", icon: ClipboardListIcon },
  { label: "Dispatches", icon: TruckIcon },
  { label: "Payments", icon: WalletIcon },
];

/** A small RentCore with sample rental content, drawn with the draft look. */
export function BrandPreview({
  look,
  assets,
  companyName,
  mode,
}: {
  look: LookSettings;
  assets: BrandingAssetIds;
  companyName: string;
  mode: ThemeMode;
}) {
  const variables = brandingCssVariables(look, mode);
  const stack = FONTS[look.fontKey].stack;
  const style = {
    ...variables,
    ...(stack ? { fontFamily: stack } : {}),
  } as CSSProperties;
  const logo = assetUrl(mode === "dark" ? (assets.logoDark ?? assets.logoLight) : assets.logoLight);

  return (
    <div
      data-testid="brand-preview"
      data-mode={mode}
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-background text-foreground",
        mode === "dark" ? "dark" : "rc-light",
      )}
      style={style}
    >
      <div className="grid min-h-72 grid-cols-[9.5rem_1fr]">
        <aside
          className="flex flex-col gap-1 border-r border-sidebar-border bg-sidebar p-3 text-sidebar-foreground"
          data-testid="preview-sidebar"
          data-sidebar-default={look.sidebarColor === null ? DEFAULT_SIDEBAR : undefined}
        >
          <div className="mb-3 flex items-center" style={{ minHeight: SIDEBAR_LOGO_HEIGHT[look.sidebarLogoSize] }}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- preview of an uploaded file
              <img
                src={logo}
                alt={`${companyName} logo`}
                style={{ height: SIDEBAR_LOGO_HEIGHT[look.sidebarLogoSize], maxWidth: "100%" }}
                className="w-auto object-contain"
              />
            ) : (
              <span className="truncate text-sm font-semibold">{companyName}</span>
            )}
          </div>
          {NAV.map((item, index) => (
            <span
              key={item.label}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-xs",
                index === 1 && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="size-3.5" aria-hidden="true" />
              {item.label}
            </span>
          ))}
        </aside>
        <div className="flex min-w-0 flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-heading text-base font-semibold">Rental orders</p>
            <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
              New rental
            </span>
          </div>
          <div className="rounded-lg border border-border bg-card p-3 text-card-foreground">
            <p className="text-xs text-muted-foreground">Revenue this month</p>
            <p className="font-heading text-xl font-semibold tabular-nums">PKR 4,826,500</p>
          </div>
          <div className="rounded-lg border border-border bg-card text-xs text-card-foreground">
            {[
              { id: "RO-0142", who: "Shinwari Marquee", label: "On rent", tone: "bg-info-muted text-info" },
              { id: "RO-0139", who: "Ayesha Durrani", label: "Overdue", tone: "bg-error-muted text-error" },
            ].map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0"
              >
                <span className="tabular-nums">{row.id}</span>
                <span className="min-w-0 flex-1 truncate">{row.who}</span>
                <span className={cn("rounded-full px-2 py-0.5 font-medium", row.tone)}>{row.label}</span>
              </div>
            ))}
          </div>
          <a
            href="#preview"
            onClick={(event) => event.preventDefault()}
            className="w-fit text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all orders
          </a>
        </div>
      </div>
    </div>
  );
}
