import type { HireInDefault } from "@/shared/domain/hire-in-pricing";
import type {
  CreateSupplierFormValues,
  UpdateSupplierFormValues,
} from "../schemas";
import type {
  CreateSupplierPayload,
  SupplierResponse,
  UpdateSupplierPayload,
} from "../types";

/** The supplier's usual hire-in rule from the form, or null when not set. */
function toHireInDefault(values: { hireRule: string; hireShare: string; hireRate: string }): HireInDefault | null {
  if (values.hireRule === "SHARE") {
    return { rule: "SHARE", sharePercent: Number(values.hireShare) };
  }
  if (values.hireRule === "FIXED" || values.hireRule === "PER_DAY") {
    const rate = Number(values.hireRate);
    return { rule: values.hireRule, rate: values.hireRate.trim() !== "" && rate >= 0 ? rate : null };
  }
  return null;
}

export function hireInFormValues(value: HireInDefault | null | undefined) {
  return {
    hireRule: value?.rule ?? "NONE",
    hireShare: value?.sharePercent != null ? String(value.sharePercent) : "",
    hireRate: value?.rate != null ? String(value.rate) : "",
  };
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null || value.trim() === "") {
    return null;
  }

  return value.trim();
}

export function toCreateSupplierPayload(
  values: CreateSupplierFormValues,
): CreateSupplierPayload {
  return {
    ...(values.supplierCode?.trim()
      ? { supplierCode: values.supplierCode.trim() }
      : {}),
    name: values.name.trim(),
    phone: values.phone.trim(),
    email: normalizeOptionalString(values.email),
    address: values.address.trim(),
    notes: normalizeOptionalString(values.notes),
    isActive: values.isActive,
    hireInDefault: toHireInDefault(values),
  };
}

export function toUpdateSupplierPayload(
  values: UpdateSupplierFormValues,
): UpdateSupplierPayload {
  return {
    name: values.name.trim(),
    phone: values.phone.trim(),
    email: normalizeOptionalString(values.email),
    address: values.address.trim(),
    notes: normalizeOptionalString(values.notes),
    isActive: values.isActive,
    hireInDefault: toHireInDefault(values),
  };
}

export function toSupplierFormValues(
  supplier: SupplierResponse,
): UpdateSupplierFormValues {
  return {
    name: supplier.name,
    phone: supplier.phone,
    email: supplier.email ?? "",
    address: supplier.address,
    notes: supplier.notes ?? "",
    isActive: supplier.isActive,
    ...hireInFormValues(supplier.hireInDefault),
  };
}
