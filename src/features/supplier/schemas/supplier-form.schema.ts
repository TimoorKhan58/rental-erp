import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number is too short")
  .max(20, "Phone number is too long")
  .regex(/^[+]?[\d\s()-]+$/, "Invalid phone number format");

const emailSchema = z
  .string()
  .trim()
  .email("Invalid email address")
  .optional()
  .nullable()
  .or(z.literal(""));


/** A share must be between 1 and 100 %. */
const hireShareCheck = (
  value: { hireRule: string; hireShare: string },
  ctx: z.RefinementCtx,
) => {
  const share = Number(value.hireShare);
  if (value.hireRule === "SHARE" && !(share > 0 && share <= 100)) {
    ctx.addIssue({ code: "custom", message: "Enter a share between 1 and 100", path: ["hireShare"] });
  }
};

const createSupplierFormObject = z.object({
  supplierCode: z.string().trim().max(50).optional().or(z.literal("")),
  name: z.string().trim().min(1, "Supplier name is required").max(200),
  phone: phoneSchema,
  email: emailSchema,
  address: z.string().trim().min(1, "Address is required").max(500),
  notes: z.string().trim().max(2000).optional().nullable().or(z.literal("")),
  isActive: z.boolean(),
  hireRule: z.string(),
  hireShare: z.string(),
  hireRate: z.string(),
});

const updateSupplierFormObject = z.object({
  name: z.string().trim().min(1, "Supplier name is required").max(200),
  phone: phoneSchema,
  email: emailSchema,
  address: z.string().trim().min(1, "Address is required").max(500),
  notes: z.string().trim().max(2000).optional().nullable().or(z.literal("")),
  isActive: z.boolean(),
  hireRule: z.string(),
  hireShare: z.string(),
  hireRate: z.string(),
});

export const createSupplierFormSchema = createSupplierFormObject.superRefine(hireShareCheck);
export const updateSupplierFormSchema = updateSupplierFormObject.superRefine(hireShareCheck);

export type CreateSupplierFormValues = z.infer<typeof createSupplierFormObject>;
export type UpdateSupplierFormValues = z.infer<typeof updateSupplierFormObject>;
