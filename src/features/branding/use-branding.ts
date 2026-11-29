"use client";

import { useQuery } from "@tanstack/react-query";

import { DEFAULT_BRANDING, type BrandingSettings } from "@/lib/branding/branding.constants";

import { useInitialBranding } from "./branding-provider";
import { getBranding } from "./services";

export const BRANDING_QUERY_KEY = ["app", "branding"] as const;

/** The signed-in business's saved branding (defaults until it sets any). */
export function useBranding(): { branding: BrandingSettings; isLoading: boolean } {
  const initial = useInitialBranding();
  const query = useQuery({
    queryKey: BRANDING_QUERY_KEY,
    queryFn: getBranding,
    staleTime: 60_000,
    ...(initial ? { initialData: { ...initial, isConfigured: true } } : {}),
  });
  return { branding: query.data ?? DEFAULT_BRANDING, isLoading: query.isLoading };
}
