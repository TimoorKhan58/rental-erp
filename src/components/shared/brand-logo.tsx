import type { ReactNode } from "react";
import { APPLICATION } from "@/constants/application";
import { cn } from "@/lib/utils";

import {
  LOGO_COLORS,
  LOGO_MARK_VIEW_BOX,
  LOGO_PATHS,
  LOGO_WORD_VIEW_BOX,
} from "./brand-logo-paths";

/**
 * - auto: official colours; the navy parts turn white in dark mode
 * - onLight: official colours, even in dark mode
 * - onDark: the navy parts are white, even in light mode
 * - mono: one colour (the surrounding text colour)
 */
export type BrandLogoTone = "auto" | "onLight" | "onDark" | "mono";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg" | "icon";
  showTagline?: boolean;
  tone?: BrandLogoTone;
  className?: string;
};

// The word is 0.54 of the mark's height, as in the official logo.
const sizeConfig = {
  icon: { mark: "size-8", word: "", tagline: "" },
  sm: { mark: "size-8", word: "h-[1.08rem]", tagline: "text-[10px]" },
  md: { mark: "size-9", word: "h-[1.22rem]", tagline: "text-xs" },
  lg: { mark: "size-11", word: "h-[1.49rem]", tagline: "text-xs" },
} as const;

const navyClass: Record<BrandLogoTone, string> = {
  auto: "fill-[#0f274c] dark:fill-white",
  onLight: "fill-[#0f274c]",
  onDark: "fill-white",
  mono: "fill-current",
};

function accentFill(tone: BrandLogoTone, color: string): string {
  return tone === "mono" ? "currentColor" : color;
}

export function BrandLogo({
  size = "md",
  showTagline = false,
  tone = "auto",
  className,
}: BrandLogoProps) {
  const config = sizeConfig[size];
  const iconOnly = size === "icon";

  const mark = (
    <svg
      viewBox={LOGO_MARK_VIEW_BOX}
      className={cn("shrink-0", config.mark, iconOnly && className)}
      {...(iconOnly ? { role: "img", "aria-label": APPLICATION.name } : { "aria-hidden": true })}
    >
      <path className={navyClass[tone]} d={LOGO_PATHS.markNavy} />
      <path fill={accentFill(tone, LOGO_COLORS.blue)} d={LOGO_PATHS.markBlue} />
      <path fill={accentFill(tone, LOGO_COLORS.teal)} d={LOGO_PATHS.markTeal} />
    </svg>
  );

  if (iconOnly) {
    return mark;
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      {mark}
      <div className="min-w-0">
        <svg
          viewBox={LOGO_WORD_VIEW_BOX}
          role="img"
          aria-label={APPLICATION.name}
          className={cn("block w-auto", config.word)}
        >
          <path className={navyClass[tone]} d={LOGO_PATHS.wordNavy} />
          <path fill={accentFill(tone, LOGO_COLORS.blue)} d={LOGO_PATHS.wordBlue} />
        </svg>
        {showTagline && (
          <p
            className={cn(
              "mt-0.5 truncate leading-tight",
              config.tagline,
              tone === "onDark" ? "text-[#ffffff]/60" : "text-muted-foreground",
            )}
          >
            {APPLICATION.tagline}
          </p>
        )}
      </div>
    </div>
  );
}

export function BrandLogoMark({ className }: { className?: string }) {
  return <BrandLogo size="icon" className={className} />;
}

export function BrandLogoWithName({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <BrandLogo size="lg" tone="onDark" />
      {children}
    </div>
  );
}
