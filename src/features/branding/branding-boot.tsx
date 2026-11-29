import type { ReactNode } from "react";

import { ThemeProvider } from "@/components/shared/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { THEME_STORAGE_KEY } from "@/config/theme";
import { getRequestBranding } from "@/lib/branding/server";

import { BrandingProvider } from "./branding-provider";
import { BrandingFavicon } from "./components/branding-favicon";

/**
 * Applies the signed-in business's branding to the very first page sent, so
 * nobody briefly sees the standard look (or another business's) first:
 * colours, fonts and corners, the tab icon, the default light/dark choice and
 * the saved logos.
 */
export async function BrandingBoot({ children }: { children: ReactNode }) {
  const requestBranding = await getRequestBranding();

  return (
    <>
      {requestBranding?.iconUrl ? (
        // The business's own tab icon; React moves this link into <head>.
        <link rel="icon" type="image/png" href={requestBranding.iconUrl} />
      ) : null}
      {requestBranding ? (
        <style id="rentcore-branding" dangerouslySetInnerHTML={{ __html: requestBranding.css }} />
      ) : null}
      <ThemeProvider
        attribute="class"
        // Light unless the business chose otherwise; a person's own choice
        // (stored in their browser) always wins over the company default.
        defaultTheme={requestBranding?.branding.look.defaultAppearance ?? "light"}
        enableSystem
        storageKey={THEME_STORAGE_KEY}
        disableTransitionOnChange
      >
        <BrandingProvider initial={requestBranding?.branding ?? null}>
          {requestBranding?.iconUrl ? <BrandingFavicon href={requestBranding.iconUrl} /> : null}
          {children}
          {/* Top centre: at the bottom right it covered the Save buttons (QA UX 12). */}
          <Toaster richColors closeButton position="top-center" />
        </BrandingProvider>
      </ThemeProvider>
    </>
  );
}
