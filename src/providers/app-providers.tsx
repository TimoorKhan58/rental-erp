"use client";

import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./auth-provider";
import { LocaleProvider } from "./locale-provider";
import { QueryProvider } from "./query-provider";

type AppProvidersProps = {
  children: ReactNode;
};

/**
 * Providers every page needs. The theme (light/dark) and the toast area live
 * in BrandingBoot, because the company's default appearance has to be read
 * per request.
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryProvider>
      <AuthProvider>
        <LocaleProvider>
          <TooltipProvider delay={300}>{children}</TooltipProvider>
        </LocaleProvider>
      </AuthProvider>
    </QueryProvider>
  );
}
