import { z } from "zod";

import {
  DateSchema,
  PositiveIntSchema,
  TrimmedStringSchema,
  UUIDSchema,
} from "@/shared/application/validation";

import { RENTAL_ORDER_STATUSES } from "@/modules/rental-order/domain/rental-order.constants";

const PositiveNumberSchema = z.coerce.number().positive();

const RentalOrderItemInputSchema = z
  .object({
    productId: UUIDSchema,
    quantity: PositiveIntSchema,
    dailyRate: PositiveNumberSchema,
    startDate: DateSchema.optional(),
    endDate: DateSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (
      (item.startDate && !item.endDate) ||
      (!item.startDate && item.endDate)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Both start and end dates are required for a custom line period",
        path: ["startDate"],
      });
    }

    if (
      item.startDate &&
      item.endDate &&
      item.endDate.getTime() < item.startDate.getTime()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Line end date cannot be before start date",
        path: ["endDate"],
      });
    }
  });

export const RentalOrderIdParamSchema = z.object({
  id: UUIDSchema,
});

export const CreateRentalOrderSchema = z
  .object({
    /**
     * The new order's id, chosen by the form. Sending the same id again (a
     * retry after a lost reply) returns the saved order, not a second one.
     */
    id: UUIDSchema.optional(),
    orderNumber: TrimmedStringSchema.max(50).optional(),
    customerId: UUIDSchema,
    warehouseId: UUIDSchema,
    startDate: DateSchema,
    endDate: DateSchema,
    remarks: TrimmedStringSchema.max(500).optional().nullable(),
    items: z.array(RentalOrderItemInputSchema).min(1),
  })
  .superRefine((value, ctx) => {
    if (value.endDate.getTime() < value.startDate.getTime()) {
      ctx.addIssue({
        code: "custom",
        message: "End date cannot be before start date",
        path: ["endDate"],
      });
    }
  });

export const UpdateRentalOrderSchema = z
  .object({
    customerId: UUIDSchema.optional(),
    warehouseId: UUIDSchema.optional(),
    startDate: DateSchema.optional(),
    endDate: DateSchema.optional(),
    remarks: TrimmedStringSchema.max(500).optional().nullable(),
    items: z.array(RentalOrderItemInputSchema).min(1).optional(),
  })
  .refine(
    (value) =>
      value.customerId !== undefined ||
      value.warehouseId !== undefined ||
      value.startDate !== undefined ||
      value.endDate !== undefined ||
      value.remarks !== undefined ||
      value.items !== undefined,
    { message: "At least one field must be provided for update" },
  )
  .superRefine((value, ctx) => {
    if (
      value.startDate !== undefined &&
      value.endDate !== undefined &&
      value.endDate.getTime() < value.startDate.getTime()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "End date cannot be before start date",
        path: ["endDate"],
      });
    }
  });

export const ReserveRentalOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: UUIDSchema,
        quantity: PositiveIntSchema,
      }),
    )
    .min(1),
});

export type CreateRentalOrderInput = z.infer<typeof CreateRentalOrderSchema>;
export type UpdateRentalOrderInput = z.infer<typeof UpdateRentalOrderSchema>;
export type ReserveRentalOrderInput = z.infer<typeof ReserveRentalOrderSchema>;
export type RentalOrderIdParamInput = z.infer<typeof RentalOrderIdParamSchema>;

export const RentalOrderStatusFilterSchema = z.enum(RENTAL_ORDER_STATUSES);
