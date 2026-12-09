import type { Prisma } from "@/generated/prisma/client";

import type { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import type { RentalOrderSummaryQuery } from "@/modules/rental-order/domain/rental-order-summary.query";
import { RENTAL_ORDER_SEARCH_FIELDS } from "@/modules/rental-order/domain/rental-order.constants";
import { buildSearchWhereFromInput } from "@/shared/infrastructure/database/repository/query/build-search";
import { mergePrismaWhere } from "@/shared/infrastructure/database/repository/query/merge-prisma-where";

export function mapRentalOrderFilter(
  filter: Record<string, unknown>,
): Prisma.RentalOrderWhereInput | undefined {
  const where: Prisma.RentalOrderWhereInput = {};

  if (filter.status !== undefined) {
    where.status = filter.status as RentalOrder["status"];
  } else if (Array.isArray(filter.statusIn)) {
    where.status = { in: filter.statusIn as Array<RentalOrder["status"]> };
  }

  if (filter.returnBefore !== undefined) {
    where.expectedReturnDate = { lt: filter.returnBefore as Date };
  }

  if (filter.customerId !== undefined) {
    where.customerId = String(filter.customerId);
  }

  if (filter.warehouseId !== undefined) {
    where.warehouseId = String(filter.warehouseId);
  }

  if (Array.isArray(filter.ids)) {
    where.id = { in: filter.ids.map(String) };
  }

  if (filter.eventFrom !== undefined) {
    where.eventEndDate = {
      ...(typeof where.eventEndDate === "object" && where.eventEndDate !== null
        ? where.eventEndDate
        : {}),
      gte: filter.eventFrom as Date,
    };
  }

  // eventTo and startTo both cap the start day; the earlier one decides.
  const startCaps = [filter.eventTo, filter.startTo].filter(
    (value): value is Date => value instanceof Date,
  );
  if (filter.startFrom !== undefined || startCaps.length > 0) {
    where.eventStartDate = {
      ...(filter.startFrom !== undefined ? { gte: filter.startFrom as Date } : {}),
      ...(startCaps.length > 0
        ? { lte: new Date(Math.min(...startCaps.map((date) => date.getTime()))) }
        : {}),
    };
  }

  return Object.keys(where).length > 0 ? where : undefined;
}

/**
 * The database form of deriveReservationStatus: nothing held, every line fully
 * held, or something in between. `quantity` is the line's quantity column.
 */
export function buildReservationWhere(
  status: "not-started" | "partial" | "complete",
  quantity: Prisma.RentalOrderItemFieldRefs["quantity"],
): Prisma.RentalOrderWhereInput {
  const anyHeld: Prisma.RentalOrderItemWhereInput = { reservedQuantity: { gt: 0 } };
  const notFullyHeld: Prisma.RentalOrderItemWhereInput = { reservedQuantity: { lt: quantity } };

  switch (status) {
    case "not-started":
      return { items: { none: anyHeld } };
    case "complete":
      return { AND: [{ items: { some: anyHeld } }, { items: { none: notFullyHeld } }] };
    case "partial":
      return { AND: [{ items: { some: anyHeld } }, { items: { some: notFullyHeld } }] };
  }
}

export function toRentalOrderFilterRecord(
  query: RentalOrderSummaryQuery,
): Record<string, unknown> | undefined {
  const filter: Record<string, unknown> = {};

  if (query.status !== undefined) {
    filter.status = query.status;
  }

  if (query.customerId !== undefined) {
    filter.customerId = query.customerId;
  }

  if (query.warehouseId !== undefined) {
    filter.warehouseId = query.warehouseId;
  }

  if (query.eventFrom !== undefined) {
    filter.eventFrom = query.eventFrom;
  }

  if (query.eventTo !== undefined) {
    filter.eventTo = query.eventTo;
  }

  return Object.keys(filter).length > 0 ? filter : undefined;
}

export function buildRentalOrderSummaryWhere(
  query: RentalOrderSummaryQuery,
): Prisma.RentalOrderWhereInput | undefined {
  const filterRecord = toRentalOrderFilterRecord(query);
  const filterWhere = filterRecord ? mapRentalOrderFilter(filterRecord) : undefined;
  const searchWhere = buildSearchWhereFromInput<Prisma.RentalOrderWhereInput>(
    query.search !== undefined && query.search.trim().length > 0
      ? { term: query.search.trim(), fields: RENTAL_ORDER_SEARCH_FIELDS }
      : undefined,
    RENTAL_ORDER_SEARCH_FIELDS,
  );

  return mergePrismaWhere(filterWhere, searchWhere);
}

export function mergeRentalOrderWhere(
  base: Prisma.RentalOrderWhereInput | undefined,
  extra: Prisma.RentalOrderWhereInput,
): Prisma.RentalOrderWhereInput {
  return mergePrismaWhere(base, extra) ?? extra;
}
