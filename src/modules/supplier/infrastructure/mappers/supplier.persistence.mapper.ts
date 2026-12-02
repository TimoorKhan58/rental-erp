import { Supplier } from "@/modules/supplier/domain/supplier.entity";
import type {
  CreateSupplierData,
  UpdateSupplierData,
} from "@/modules/supplier/domain/supplier.types";
import {
  createEmail,
  createPhoneNumber,
  createSupplierCode,
} from "@/modules/supplier/domain";
import { Prisma } from "@/generated/prisma/client";
import { readHireInDefault, type HireInDefault } from "@/shared/domain/hire-in-pricing";
import type { SupplierId } from "@/shared/domain/ids";

const toJson = (value: HireInDefault | null) =>
  value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);

export function toSupplierDomain(record: {
  id: string;
  supplierCode: string;
  name: string;
  phone: string;
  email: string | null;
  address: string;
  notes: string | null;
  isActive: boolean;
  hireInDefault?: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
}): Supplier {
  return Supplier.reconstitute({
    id: record.id as SupplierId,
    supplierCode: createSupplierCode(record.supplierCode),
    name: record.name,
    phone: createPhoneNumber(record.phone),
    email: createEmail(record.email),
    address: record.address,
    notes: record.notes,
    isActive: record.isActive,
    hireInDefault: readHireInDefault(record.hireInDefault),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export function toSupplierCreateInput(data: CreateSupplierData) {
  return {
    supplierCode: data.supplierCode,
    name: data.name,
    phone: data.phone,
    email: data.email,
    address: data.address,
    notes: data.notes ?? null,
    isActive: data.isActive ?? true,
    ...(data.hireInDefault ? { hireInDefault: toJson(data.hireInDefault) } : {}),
  };
}

export function toSupplierUpdateInput(data: UpdateSupplierData) {
  return {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.phone !== undefined ? { phone: data.phone } : {}),
    ...(data.email !== undefined ? { email: data.email } : {}),
    ...(data.address !== undefined ? { address: data.address } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
    ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    ...(data.hireInDefault !== undefined ? { hireInDefault: toJson(data.hireInDefault) } : {}),
  };
}
