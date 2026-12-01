import { z } from "zod";

import {
  DateSchema,
  PositiveIntSchema,
  TrimmedStringSchema,
  UUIDSchema,
} from "@/shared/application/validation";

const ReturnItemInputSchema = z.object({
  rentalOrderItemId: UUIDSchema,
  dispatchItemId: UUIDSchema.optional().nullable(),
  quantity: PositiveIntSchema,
  ownedQuantity: z.coerce.number().int().min(0).optional().nullable(),
  externalQuantity: z.coerce.number().int().min(0).optional().nullable(),
  notes: TrimmedStringSchema.max(500).optional().nullable(),
});

export const ReturnIdParamSchema = z.object({
  id: UUIDSchema,
});

export const CreateReturnSchema = z.object({
  /**
   * The new return's id, chosen by the form. Sending the same id again (a double
   * click, or a retry after a lost reply) returns the saved return.
   */
  id: UUIDSchema.optional(),
  returnNumber: TrimmedStringSchema.max(50).optional(),
  rentalOrderId: UUIDSchema,
  dispatchId: UUIDSchema,
  returnDate: DateSchema,
  remarks: TrimmedStringSchema.max(500).optional().nullable(),
  items: z.array(ReturnItemInputSchema).min(1),
});

export const UpdateReturnSchema = z
  .object({
    returnDate: DateSchema.optional(),
    remarks: TrimmedStringSchema.max(500).optional().nullable(),
    items: z.array(ReturnItemInputSchema).min(1).optional(),
  })
  .refine(
    (value) =>
      value.returnDate !== undefined ||
      value.remarks !== undefined ||
      value.items !== undefined,
    { message: "At least one field must be provided for update" },
  );

export const InspectReturnSchema = z.object({
  items: z
    .array(
      z.object({
        rentalOrderItemId: UUIDSchema,
        goodQuantity: z.coerce.number().int().min(0),
        damagedQuantity: z.coerce.number().int().min(0),
        lostQuantity: z.coerce.number().int().min(0),
        missingQuantity: z.coerce.number().int().min(0).default(0),
        ownedGoodQuantity: z.coerce.number().int().min(0).optional(),
        ownedDamagedQuantity: z.coerce.number().int().min(0).optional(),
        ownedLostQuantity: z.coerce.number().int().min(0).optional(),
        externalGoodQuantity: z.coerce.number().int().min(0).optional(),
        externalDamagedQuantity: z.coerce.number().int().min(0).optional(),
        externalLostQuantity: z.coerce.number().int().min(0).optional(),
        notes: TrimmedStringSchema.max(500).optional().nullable(),
      }),
    )
    .min(1),
});

export type CreateReturnInput = z.infer<typeof CreateReturnSchema>;
export type UpdateReturnInput = z.infer<typeof UpdateReturnSchema>;
export type InspectReturnInput = z.infer<typeof InspectReturnSchema>;
export type ReturnIdParamInput = z.infer<typeof ReturnIdParamSchema>;
