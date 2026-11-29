import { unstable_rethrow } from "next/navigation";
import { cache } from "react";

import { getServerSession } from "@/lib/auth/session";
import prisma from "@/lib/prisma";
import { createAppLogger } from "@/shared/infrastructure/logging";
import { ensureActiveErpUser } from "@/shared/infrastructure/auth/ensure-active-erp-user";
import { resolveSessionUser } from "@/shared/infrastructure/auth/resolve-session-user";
import { runInOrganization } from "@/shared/infrastructure/tenancy/organization-scope";

import { assetUrl, DEFAULT_BRANDING, type BrandingSettings } from "./branding.constants";
import { buildBrandingCss } from "./branding-theme";
import { coerceBranding } from "./branding.schemas";

export type RequestBranding = {
  branding: BrandingSettings;
  /** CSS for the whole app, ready to put in a <style> tag. */
  css: string;
  iconUrl: string | null;
};

/**
 * The signed-in user's business branding, for the first paint. Anyone not
 * signed in (or when anything goes wrong) gets null, so the page shows the
 * standard RentCore look and never another business's.
 */
export const getRequestBranding = cache(async (): Promise<RequestBranding | null> => {
  try {
    const session = await getServerSession();
    if (session === null) {
      return null;
    }
    const user = resolveSessionUser(session);
    if (user === null) {
      return null;
    }
    const { organizationId } = await ensureActiveErpUser(user.erpUserId);
    const row = await runInOrganization(organizationId, () => prisma.brandingSetting.findFirst());
    if (row === null) {
      return null;
    }
    const branding = coerceBranding(row as Record<string, unknown>);
    return {
      branding,
      css: buildBrandingCss(branding.look),
      iconUrl: assetUrl(branding.assets.icon ?? branding.assets.logoLight),
    };
  } catch (error) {
    // Next signals "this page is per-request" with an error; let it through.
    unstable_rethrow(error);
    createAppLogger().warn("Branding lookup failed; using the standard look", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
});

export { DEFAULT_BRANDING };
