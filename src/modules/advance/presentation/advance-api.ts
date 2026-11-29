import type { NextRequest } from "next/server";

import { AdvanceService } from "@/modules/advance/application/advance.service";
import type { Permission } from "@/shared/application/authorization";
import { assertPermission } from "@/shared/application/authorization";
import { createSharedDepsFromExecutionContext } from "@/shared/infrastructure/di/shared-deps";
import {
  normalizeError,
  serializeAppError,
} from "@/shared/infrastructure/errors";
import {
  errorResponse,
  successResponse,
} from "@/shared/infrastructure/http/api-response";
import {
  authenticateApiRequest,
  runInRequestOrganization,
  toUnauthorizedRouteResult,
} from "@/shared/infrastructure/http/authenticate-api-request";
import { getRequestId } from "@/shared/infrastructure/http/headers";
import { runCatchingApiHandler } from "@/shared/infrastructure/http/run-catching-api-handler";
import { toJsonResponse } from "@/shared/infrastructure/http/to-json-response";

/** Runs one advance request as the signed-in user, in their business. */
export async function runAdvanceRoute<T>(
  request: NextRequest,
  options: {
    route: string;
    httpMethod: string;
    permission: Permission;
    handler: (service: AdvanceService) => Promise<T>;
  },
): Promise<Response> {
  return runCatchingApiHandler(request, async () => {
    const requestId = getRequestId(request.headers);

    try {
      const { ctx } = await authenticateApiRequest(
        request,
        options.route,
        options.httpMethod,
      );
      assertPermission(ctx.request, options.permission);

      const service = new AdvanceService(
        createSharedDepsFromExecutionContext(ctx),
        ctx.request.userId,
      );
      const data = await runInRequestOrganization(ctx, () =>
        options.handler(service),
      );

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
