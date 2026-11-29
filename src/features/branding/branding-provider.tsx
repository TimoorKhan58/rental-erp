"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { BrandingSettings } from "@/lib/branding/branding.constants";

const BrandingInitialContext = createContext<BrandingSettings | null>(null);

/** Hands the server-read branding to the client, so the first paint is right. */
export function BrandingProvider({
  initial,
  children,
}: {
  initial: BrandingSettings | null;
  children: ReactNode;
}) {
  return <BrandingInitialContext.Provider value={initial}>{children}</BrandingInitialContext.Provider>;
}

export function useInitialBranding(): BrandingSettings | null {
  return useContext(BrandingInitialContext);
}
