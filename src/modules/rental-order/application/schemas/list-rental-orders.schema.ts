import { RENTAL_ORDER_STAGES } from "@/modules/rental-order/domain/rental-order-stage";
import {
  IdListSchema,
  OptionalDateSchema,
  PaginationSchema,
  UUIDSchema,
} from "@/shared/application/validation";
import { z } from "zod";

import { RENTAL_ORDER_SORT_FIELDS } from "@/modules/rental-order/domain/rental-order.constants";

import { RentalOrderStatusFilterSchema } from "./rental-order.schemas";

export const ListRentalOrdersSchema = PaginationSchema.extend({
  status: RentalOrderStatusFilterSchema.optional(),
  stage: z.enum(RENTAL_ORDER_STAGES).optional(),
  /** How much of the order's stock is held; see deriveReservationStatus. */
  reservationStatus: z.enum(["not-started", "partial", "complete"]).optional(),
  customerId: UUIDSchema.optional(),
  warehouseId: UUIDSchema.optional(),
  /**
   * Only these orders (comma-separated ids, at most 100), so a list of
   * dispatches, returns or invoices can show the order number of every row it
   * shows, however old the order. Huge-data test, 2026-12-09.
   */
  ids: IdListSchema,
  sortBy: z.enum(RENTAL_ORDER_SORT_FIELDS).optional(),
  /** Inclusive range start — orders whose event window overlaps [eventFrom, eventTo]. */
  eventFrom: OptionalDateSchema,
  /** Inclusive range end — orders whose event window overlaps [eventFrom, eventTo]. */
  eventTo: OptionalDateSchema,
  /** Inclusive: orders whose rental starts on or after this day. */
  startFrom: OptionalDateSchema,
  /** Inclusive: orders whose rental starts on or before this day. */
  startTo: OptionalDateSchema,
}).superRefine((value, ctx) => {
  if (value.search !== undefined && value.search.length > 200) {
    ctx.addIssue({
      code: "custom",
      message: "Search term must not exceed 200 characters",
      path: ["search"],
    });
  }

  if (
    value.eventFrom !== undefined &&
    value.eventTo !== undefined &&
    value.eventTo.getTime() < value.eventFrom.getTime()
  ) {
    ctx.addIssue({
      code: "custom",
      message: "eventTo cannot be before eventFrom",
      path: ["eventTo"],
    });
  }

  if (
    value.startFrom !== undefined &&
    value.startTo !== undefined &&
    value.startTo.getTime() < value.startFrom.getTime()
  ) {
    ctx.addIssue({
      code: "custom",
      message: "startTo cannot be before startFrom",
      path: ["startTo"],
    });
  }
});

export type ListRentalOrdersInput = z.infer<typeof ListRentalOrdersSchema>;
