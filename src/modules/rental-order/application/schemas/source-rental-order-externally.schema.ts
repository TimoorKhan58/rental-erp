import { HIRE_IN_PRICE_RULES } from "@/shared/domain/hire-in-pricing";
import { z } from "zod";

import {
  PositiveIntSchema,
  UUIDSchema,
} from "@/shared/application/validation";

const NonNegativeNumberSchema = z.coerce.number().nonnegative();

export const SourceRentalOrderExternallySchema = z
  .object({
    rentalOrderItemId: UUIDSchema,
    supplierId: UUIDSchema,
    quantity: PositiveIntSchema,
    unitCost: NonNegativeNumberSchema,
    /** How the cost is worked out (default: a fixed price per item). */
    priceRule: z.enum(HIRE_IN_PRICE_RULES).optional(),
    /** For a share: the supplier's % of the customer price. */
    sharePercent: z.coerce.number().positive().max(100).optional().nullable(),
  })
  .strict();

export type SourceRentalOrderExternallyInput = z.infer<
  typeof SourceRentalOrderExternallySchema
>;
