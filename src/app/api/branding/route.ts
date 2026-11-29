import type { NextRequest } from "next/server";

import { runBrandingRoute } from "@/modules/branding/presentation/branding-api";
import { PERMISSIONS } from "@/shared/application/authorization";

export async function GET(request: NextRequest): Promise<Response> {
  return runBrandingRoute(request, {
    route: "/api/branding",
    httpMethod: "GET",
    handler: (service) => service.get(),
  });
}

export async function PUT(request: NextRequest): Promise<Response> {
  const body: unknown = await request.json().catch(() => ({}));
  return runBrandingRoute(request, {
    route: "/api/branding",
    httpMethod: "PUT",
    permission: PERMISSIONS.settings.update,
    handler: (service) => service.save(body),
  });
}
