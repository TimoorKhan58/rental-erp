import type { NextRequest } from "next/server";
import { z } from "zod";

import { runAdvanceRoute } from "@/modules/advance/presentation/advance-api";
import { PERMISSIONS } from "@/shared/application/authorization";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const SettleSchema = z.object({ keepAmount: z.coerce.number().min(0).default(0) });

/** Pays back the advance an order holds, keeping `keepAmount` as a cancellation fee. */
export async function POST(request: NextRequest, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => ({}));
  return runAdvanceRoute(request, {
    route: `/api/rental-orders/${id}/advances/settle`,
    httpMethod: "POST",
    permission: PERMISSIONS.payments.create,
    handler: (service) =>
      service.settleOnCancel({
        rentalOrderId: id,
        keepAmount: SettleSchema.parse(body).keepAmount,
      }),
  });
}
