import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";
import { isInvoiceNumberConflict } from "@/modules/rental-invoice/application/services/is-invoice-number-conflict";
import { ConflictError } from "@/shared/infrastructure/errors";
import { mapDriverAdapterError } from "@/shared/infrastructure/errors/driver-adapter-error";

import { extractConflictTarget, mapPrismaError } from "./prisma-error-mapper";

/** The P2002 shape Prisma 7 + @prisma/adapter-pg really produces (captured 2026-12-09). */
function adapterP2002(constraint: Record<string, unknown>): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta: {
      modelName: "RentalInvoice",
      driverAdapterError: {
        name: "DriverAdapterError",
        cause: {
          originalCode: "23505",
          originalMessage: "duplicate key value violates unique constraint",
          kind: "UniqueConstraintViolation",
          constraint,
          table: "rental_invoices",
        },
      },
    },
  });
}

describe("unique clash target with the Prisma 7 driver adapter", () => {
  it("keeps the classic meta.target", () => {
    expect(extractConflictTarget({ target: ["invoiceNumber"] })).toEqual(["invoiceNumber"]);
  });

  it("reads the constraint index from driverAdapterError", () => {
    const error = adapterP2002({ index: "rental_invoices_organizationId_invoiceNumber_key" });
    expect(extractConflictTarget(error.meta)).toBe("rental_invoices_organizationId_invoiceNumber_key");
  });

  it("prefers the constraint fields when given", () => {
    const error = adapterP2002({ fields: ["organizationId", "invoiceNumber"] });
    expect(extractConflictTarget(error.meta)).toEqual(["organizationId", "invoiceNumber"]);
  });

  it("is undefined when nothing names the constraint", () => {
    expect(extractConflictTarget(undefined)).toBeUndefined();
    expect(extractConflictTarget({ modelName: "X" })).toBeUndefined();
  });

  it("maps an adapter P2002 to a conflict that names the constraint", () => {
    const mapped = mapPrismaError(adapterP2002({ index: "rental_invoices_organizationId_invoiceNumber_key" }));
    expect(mapped).toBeInstanceOf(ConflictError);
    expect((mapped as ConflictError).details).toEqual({
      target: "rental_invoices_organizationId_invoiceNumber_key",
    });
  });

  it("recognises an invoice-number clash so it can be retried", () => {
    const mapped = mapPrismaError(adapterP2002({ index: "rental_invoices_organizationId_invoiceNumber_key" }));
    expect(isInvoiceNumberConflict(mapped)).toBe(true);
  });

  it("does not treat other unique clashes as invoice-number clashes", () => {
    const mapped = mapPrismaError(adapterP2002({ index: "organizations_slug_key" }));
    expect(isInvoiceNumberConflict(mapped)).toBe(false);
  });

  it("names the constraint on a raw DriverAdapterError too", () => {
    const raw = Object.assign(new Error("duplicate key"), {
      name: "DriverAdapterError",
      cause: { kind: "UniqueConstraintViolation", constraint: { fields: ["invoiceNumber"] } },
    });
    const mapped = mapDriverAdapterError(raw);
    expect(mapped).toBeInstanceOf(ConflictError);
    expect((mapped as ConflictError).details).toEqual({ target: ["invoiceNumber"] });
  });
});
