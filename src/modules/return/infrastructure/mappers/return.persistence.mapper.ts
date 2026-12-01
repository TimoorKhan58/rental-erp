import type { Prisma } from "@/generated/prisma/client";
import { Prisma as PrismaNamespace } from "@/generated/prisma/client";
import { Return } from "@/modules/return/domain";
import {
  RETURN_STATUSES,
  type ReturnStatus,
} from "@/modules/return/domain";
import { validateReturnItems } from "@/modules/return/domain/return.rules";
import type {
  CreateReturnData,
  UpdateReturnData,
  UpdateReturnStatusData,
} from "@/modules/return/domain";
import type { ReturnItemProps } from "@/modules/return/domain/return.types";
import type {
  DispatchId,
  RentalOrderId,
  ReturnInspectionId,
  UserId,
} from "@/shared/domain/ids";

function toDomainStatus(status: string): ReturnStatus {
  if ((RETURN_STATUSES as readonly string[]).includes(status)) {
    return status as ReturnStatus;
  }

  throw new Error(`Unsupported return status for module: ${status}`);
}

export function toReturnDomain(record: {
  id: string;
  returnNumber: string;
  rentalOrderId: string;
  dispatchId: string;
  inspectionDate: Date;
  inspectedById: string;
  remarks: string | null;
  status: string;
  receivedAt: Date | null;
  inspectedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    rentalOrderItemId: string;
    returnedQuantity: number;
    ownedQuantity?: number | null;
    externalQuantity?: number | null;
    goodQuantity: number;
    brokenQuantity: number;
    lostQuantity: number;
    missingQuantity?: number;
    ownedGoodQuantity?: number;
    ownedDamagedQuantity?: number;
    ownedLostQuantity?: number;
    externalGoodQuantity?: number;
    externalDamagedQuantity?: number;
    externalLostQuantity?: number;
    notes: string | null;
  }>;
}): Return {
  return Return.reconstitute({
    id: record.id as ReturnInspectionId,
    returnNumber: record.returnNumber,
    rentalOrderId: record.rentalOrderId as RentalOrderId,
    dispatchId: record.dispatchId as DispatchId,
    returnDate: record.inspectionDate,
    remarks: record.remarks,
    status: toDomainStatus(record.status),
    receivedAt: record.receivedAt,
    inspectedAt: record.inspectedAt,
    completedAt: record.completedAt,
    items: record.items.map((item) => ({
      id: item.id,
      rentalOrderItemId: item.rentalOrderItemId,
      dispatchItemId: null,
      returnedQuantity: item.returnedQuantity,
      ownedQuantity: item.ownedQuantity ?? null,
      externalQuantity: item.externalQuantity ?? null,
      goodQuantity: item.goodQuantity,
      damagedQuantity: item.brokenQuantity,
      lostQuantity: item.lostQuantity,
      missingQuantity: item.missingQuantity ?? 0,
      ownedGoodQuantity: item.ownedGoodQuantity ?? 0,
      ownedDamagedQuantity: item.ownedDamagedQuantity ?? 0,
      ownedLostQuantity: item.ownedLostQuantity ?? 0,
      externalGoodQuantity: item.externalGoodQuantity ?? 0,
      externalDamagedQuantity: item.externalDamagedQuantity ?? 0,
      externalLostQuantity: item.externalLostQuantity ?? 0,
      notes: item.notes,
    })),
    createdById: record.inspectedById as UserId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export function toReturnCreateInput(
  data: CreateReturnData,
): Prisma.ReturnInspectionCreateInput {
  const normalized = Return.create(data);

  return {
    ...(data.id !== undefined ? { id: data.id } : {}),
    returnNumber: normalized.returnNumber,
    rentalOrder: { connect: { id: normalized.rentalOrderId } },
    dispatch: { connect: { id: normalized.dispatchId } },
    inspectionDate: normalized.returnDate,
    inspectedBy: { connect: { id: normalized.createdById } },
    remarks: normalized.remarks,
    status: "DRAFT",
    items: {
      create: normalized.items.map((item) => ({
        rentalOrderItem: { connect: { id: item.rentalOrderItemId } },
        returnedQuantity: item.returnedQuantity,
        ownedQuantity: item.ownedQuantity,
        externalQuantity: item.externalQuantity,
        goodQuantity: 0,
        brokenQuantity: 0,
        repairQuantity: 0,
        lostQuantity: 0,
        missingQuantity: 0,
        ownedGoodQuantity: 0,
        ownedDamagedQuantity: 0,
        ownedLostQuantity: 0,
        externalGoodQuantity: 0,
        externalDamagedQuantity: 0,
        externalLostQuantity: 0,
        damageCharge: new PrismaNamespace.Decimal(0),
        notes: item.notes,
      })),
    },
  };
}

export function toReturnUpdateInput(
  data: UpdateReturnData,
): Prisma.ReturnInspectionUpdateInput {
  const update: Prisma.ReturnInspectionUpdateInput = {};

  if (data.returnDate !== undefined) {
    update.inspectionDate = data.returnDate;
  }

  if (data.remarks !== undefined) {
    update.remarks = data.remarks;
  }

  if (data.items !== undefined) {
    const normalizedItems = validateReturnItems(data.items);

    update.items = {
      deleteMany: {},
      create: normalizedItems.map((item) => ({
        rentalOrderItem: { connect: { id: item.rentalOrderItemId } },
        returnedQuantity: item.returnedQuantity,
        ownedQuantity: item.ownedQuantity,
        externalQuantity: item.externalQuantity,
        goodQuantity: 0,
        brokenQuantity: 0,
        repairQuantity: 0,
        lostQuantity: 0,
        missingQuantity: 0,
        ownedGoodQuantity: 0,
        ownedDamagedQuantity: 0,
        ownedLostQuantity: 0,
        externalGoodQuantity: 0,
        externalDamagedQuantity: 0,
        externalLostQuantity: 0,
        damageCharge: new PrismaNamespace.Decimal(0),
        notes: item.notes,
      })),
    };
  }

  return update;
}

export function toReturnStatusUpdateInput(
  data: UpdateReturnStatusData,
): Prisma.ReturnInspectionUpdateInput {
  const update: Prisma.ReturnInspectionUpdateInput = {
    status: data.status,
  };

  if (data.receivedAt !== undefined) {
    update.receivedAt = data.receivedAt;
  }

  if (data.inspectedAt !== undefined) {
    update.inspectedAt = data.inspectedAt;
  }

  if (data.completedAt !== undefined) {
    update.completedAt = data.completedAt;
  }

  if (data.items !== undefined) {
    update.items = {
      update: data.items.map((item) => ({
        where: { id: item.id },
        data: toReturnItemConditionUpdateInput(item),
      })),
    };
  }

  return update;
}

/** Inspection result columns for one return item (domain "damaged" = DB "broken"). */
export function toReturnItemConditionUpdateInput(
  item: ReturnItemProps,
): Prisma.ReturnInspectionItemUpdateManyMutationInput {
  return {
    goodQuantity: item.goodQuantity,
    brokenQuantity: item.damagedQuantity,
    lostQuantity: item.lostQuantity,
    missingQuantity: item.missingQuantity,
    ownedGoodQuantity: item.ownedGoodQuantity,
    ownedDamagedQuantity: item.ownedDamagedQuantity,
    ownedLostQuantity: item.ownedLostQuantity,
    externalGoodQuantity: item.externalGoodQuantity,
    externalDamagedQuantity: item.externalDamagedQuantity,
    externalLostQuantity: item.externalLostQuantity,
    notes: item.notes,
  };
}

export const RETURN_INCLUDE = {
  items: true,
} as const satisfies Prisma.ReturnInspectionInclude;
