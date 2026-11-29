import type { NextRequest } from "next/server";

import { ASSET_SLOTS, type BrandingAssetSlot } from "@/lib/branding/branding.constants";
import { runBrandingRoute } from "@/modules/branding/presentation/branding-api";
import { PERMISSIONS } from "@/shared/application/authorization";
import { ValidationError } from "@/shared/infrastructure/errors";

/** Stages an upload (multipart: `slot` and `file`). Not used until a save. */
export async function POST(request: NextRequest): Promise<Response> {
  return runBrandingRoute(request, {
    route: "/api/branding/assets",
    httpMethod: "POST",
    permission: PERMISSIONS.settings.update,
    handler: async (service) => {
      const form = await request.formData().catch(() => null);
      const slot = form?.get("slot");
      const file = form?.get("file");

      if (typeof slot !== "string" || !ASSET_SLOTS.includes(slot as BrandingAssetSlot)) {
        throw new ValidationError({ message: "Choose which image this is." });
      }
      if (!(file instanceof File)) {
        throw new ValidationError({ message: "Choose an image file." });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      return service.stageAsset(slot as BrandingAssetSlot, bytes);
    },
  });
}
