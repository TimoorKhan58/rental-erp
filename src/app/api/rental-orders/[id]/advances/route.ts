import type { NextRequest } from "next/server";

import { CreateAdvanceSchema } from "@/modules/advance/application/advance.schemas";
import { runAdvanceRoute } from "@/modules/advance/presentation/advance-api";
import { PERMISSIONS } from "@/shared/application/authorization";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return runAdvanceRoute(request, {
    route: `/api/rental-orders/${id}/advances`,
    httpMethod: "GET",
    permission: PERMISSIONS.payments.read,
    handler: (service) => service.listForOrder(id),
  });
}

export async function POST(request: NextRequest, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => ({}));
  return runAdvanceRoute(request, {
    route: `/api/rental-orders/${id}/advances`,
    httpMethod: "POST",
    permission: PERMISSIONS.payments.create,
    handler: (service) =>
      service.create(
        CreateAdvanceSchema.parse({ ...(body as Record<string, unknown>), rentalOrderId: id }),
      ),
  });
}
