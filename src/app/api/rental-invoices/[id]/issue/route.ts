import type { NextRequest } from "next/server";

import { runAdvanceRoute } from "@/modules/advance/presentation/advance-api";
import { PERMISSIONS } from "@/shared/application/authorization";
import { handleIssueRentalInvoice } from "@/modules/rental-invoice/presentation/routes/rental-invoice-api.routes";

import { resolveRentalInvoiceApplicationServices } from "../../_composition/resolve-rental-invoice-services";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const { id } = await context.params;
  const response = await handleIssueRentalInvoice(
    request,
    id,
    resolveRentalInvoiceApplicationServices,
  );

  if (response.ok) {
    // Advances the customer already paid for this order pay the new invoice.
    // If this fails the invoice is still issued; the invoice page can apply
    // them again.
    await runAdvanceRoute(request, {
      route: `/api/rental-invoices/${id}/apply-advances`,
      httpMethod: "POST",
      permission: PERMISSIONS.payments.create,
      handler: (service) => service.applyToInvoice(id),
    }).catch(() => undefined);
  }

  return response;
}
