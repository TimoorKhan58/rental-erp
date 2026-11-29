import type { NextRequest } from "next/server";

import { BrandingService } from "@/modules/branding/application/branding.service";
import type { Permission } from "@/shared/application/authorization";
import { assertPermission } from "@/shared/application/authorization";
import { createSharedDepsFromExecutionContext } from "@/shared/infrastructure/di/shared-deps";
import { normalizeError, serializeAppError } from "@/shared/infrastructure/errors";
import { errorResponse, successResponse } from "@/shared/infrastructure/http/api-response";
import {
  authenticateApiRequest,
  runInRequestOrganization,
  toUnauthorizedRouteResult,
} from "@/shared/infrastructure/http/authenticate-api-request";
import { getRequestId } from "@/shared/infrastructure/http/headers";
import { runCatchingApiHandler } from "@/shared/infrastructure/http/run-catching-api-handler";
import { toJsonResponse } from "@/shared/infrastructure/http/to-json-response";

type Options<T> = {
  route: string;
  httpMethod: string;
  /** Leave out for "any signed-in user" (reading the look is not secret). */
  permission?: Permission;
  handler: (service: BrandingService) => Promise<T>;
  /** Builds a raw response (an image) instead of the usual JSON envelope. */
  raw?: (data: T) => Response;
};

/** Runs one branding request as the signed-in user, in their business. */
export async function runBrandingRoute<T>(
  request: NextRequest,
  options: Options<T>,
): Promise<Response> {
  return runCatchingApiHandler(request, async () => {
    const requestId = getRequestId(request.headers);

    try {
      const { ctx } = await authenticateApiRequest(request, options.route, options.httpMethod);
      if (options.permission) {
        assertPermission(ctx.request, options.permission);
      }

      const service = new BrandingService(
        createSharedDepsFromExecutionContext(ctx),
        ctx.request.userId,
      );
      const data = await runInRequestOrganization(ctx, () => options.handler(service));

      if (options.raw) {
        return options.raw(data);
      }
      return toJsonResponse({ status: 200, body: successResponse(data, requestId) });
    } catch (error) {
      const authFailure = toUnauthorizedRouteResult(error, requestId);
      if (authFailure.status === 401) {
        return toJsonResponse(authFailure);
      }

      const normalized = normalizeError(error);
      const serialized = serializeAppError(normalized, requestId);
      return toJsonResponse({
        status: normalized.httpStatus,
        body: errorResponse(serialized.error, requestId),
      });
    }
  });
}
