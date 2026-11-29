import type { NextRequest } from "next/server";

import { runBrandingRoute } from "@/modules/branding/presentation/branding-api";
import { ValidationError } from "@/shared/infrastructure/errors";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Serves an uploaded logo or icon to signed-in users of the same business. */
export async function GET(request: NextRequest, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return runBrandingRoute(request, {
    route: `/api/branding/assets/${id}`,
    httpMethod: "GET",
    handler: async (service) => {
      if (!UUID.test(id)) {
        throw new ValidationError({ message: "Invalid image id" });
      }
      return service.getAsset(id);
    },
    raw: (asset) =>
      new Response(new Uint8Array(asset.data), {
        headers: {
          "Content-Type": asset.contentType,
          "Content-Length": String(asset.data.length),
          // A new upload always gets a new id, so a file never changes.
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      }),
  });
}
