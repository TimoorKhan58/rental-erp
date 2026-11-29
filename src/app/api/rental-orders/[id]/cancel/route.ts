import type { NextRequest } from "next/server";

import { runAdvanceRoute } from "@/modules/advance/presentation/advance-api";
import { PERMISSIONS } from "@/shared/application/authorization";
import { UnprocessableError } from "@/shared/infrastructure/errors";
import { handleCancelRentalOrder } from "@/modules/rental-order/presentation/routes/rental-order-api.routes";

import { resolveRentalOrderApplicationServices } from "../../_composition/resolve-rental-order-services";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const { id } = await context.params;

  // An order that still holds an advance cannot be cancelled until the
  // advance is refunded or kept as a fee (the cancel dialog asks which).
  const held = await runAdvanceRoute(request, {
    route: `/api/rental-orders/${id}/cancel`,
    httpMethod: "POST",
    permission: PERMISSIONS.rentalOrders.cancel,
    handler: async (service) => {
      const amount = await service.heldForOrder(id);
      if (amount > 0) {
        throw new UnprocessableError({
          message: `This order holds an advance of ${amount.toFixed(2)}. Refund it, or keep a fee, before cancelling.`,
        });
      }
      return { held: 0 };
    },
  });
  if (!held.ok) {
    return held;
  }

  return handleCancelRentalOrder(
    request,
    id,
    resolveRentalOrderApplicationServices,
  );
}
