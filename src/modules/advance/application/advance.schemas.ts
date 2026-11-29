import { z } from "zod";

import { PAYMENT_METHODS } from "@/modules/payment/domain/payment.constants";
import {
  DateSchema,
  TrimmedStringSchema,
  UUIDSchema,
} from "@/shared/application/validation";

export const CreateAdvanceSchema = z.object({
  rentalOrderId: UUIDSchema,
  advanceDate: DateSchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
  amount: z.coerce.number().positive(),
  referenceNumber: TrimmedStringSchema.max(100).optional().nullable(),
  notes: TrimmedStringSchema.max(500).optional().nullable(),
});

export type CreateAdvanceInput = z.infer<typeof CreateAdvanceSchema>;

export const AdvanceIdSchema = z.object({ id: UUIDSchema });
