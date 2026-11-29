import type { NextRequest } from "next/server";

import { runAdvanceRoute } from "@/modules/advance/presentation/advance-api";
import { PERMISSIONS } from "@/shared/application/authorization";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  return runAdvanceRoute(request, {
    route: `/api/rental-invoices/${id}/apply-advances`,
    httpMethod: "POST",
    permission: PERMISSIONS.payments.create,
    handler: (service) => service.applyToInvoice(id),
  });
}
