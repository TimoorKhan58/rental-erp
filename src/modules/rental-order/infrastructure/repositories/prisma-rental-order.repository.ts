import { RENTAL_ORDER_STAGE_STATUSES } from "@/modules/rental-order/domain/rental-order-stage";
import type { Prisma } from "@/generated/prisma/client";
import type { RentalOrderListQuery } from "@/modules/rental-order/domain/rental-order-list.query";
import type { RentalOrderSummaryQuery } from "@/modules/rental-order/domain/rental-order-summary.query";
import type { RentalOrderSummaryResult } from "@/modules/rental-order/domain/rental-order-summary.types";
import { computeRentalOrderSummaryResult } from "@/modules/rental-order/domain/rental-order-summary.rules";
import { RENTAL_ORDER_STATUSES } from "@/modules/rental-order/domain/rental-order.constants";
import type {
  ProductId,
  RentalOrderId,
  WarehouseId,
} from "@/shared/domain/ids";
import type { PaginatedResult } from "@/shared/domain/pagination";
import type { RepositoryRunner } from "@/shared/infrastructure/database";
import { mergePrismaWhere } from "@/shared/infrastructure/database/repository/query/merge-prisma-where";
import {
  createRepositoryQuerySpec,
  repositoryCreate,
  repositoryFindFirst,
  repositoryFindMany,
  repositoryUpdate,
  runRepositoryPagedQuery,
} from "@/shared/infrastructure/database";

import { AVAILABILITY_COMMITMENT_STATUSES } from "@/modules/rental-order/domain/rental-order.availability.rules";
import type {
  AvailabilityCommitmentLineProjection,
  FindAvailabilityCommitmentLinesParams,
} from "@/modules/rental-order/domain/rental-order.availability.projection";
import { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import type { IRentalOrderRepository } from "@/modules/rental-order/domain/rental-order.repository.interface";
import type {
  CreateRentalOrderData,
  UpdateRentalOrderData,
  UpdateRentalOrderReserveData,
} from "@/modules/rental-order/domain/rental-order.types";
import { RENTAL_ORDER_SEARCH_FIELDS, type RentalOrderStatus } from "@/modules/rental-order/domain/rental-order.constants";

import {
  RENTAL_ORDER_INCLUDE,
  toRentalOrderCreateInput,
  toRentalOrderDomain,
  toRentalOrderReserveUpdateInput,
  toRentalOrderUpdateInput,
} from "../mappers/rental-order.persistence.mapper";
import {
  buildRentalOrderSummaryWhere,
  buildReservationWhere,
  mapRentalOrderFilter,
} from "./rental-order-query.filters";

const MODEL = "RentalOrder";

const DEFAULT_ORDER_BY: Prisma.RentalOrderOrderByWithRelationInput = {
  createdAt: "desc",
};

function mapRentalOrderSort(
  sort: Record<string, "asc" | "desc"> | undefined,
): Prisma.RentalOrderOrderByWithRelationInput {
  if (sort === undefined || Object.keys(sort).length === 0) {
    return DEFAULT_ORDER_BY;
  }

  return sort as Prisma.RentalOrderOrderByWithRelationInput;
}

export class PrismaRentalOrderRepository implements IRentalOrderRepository {
  constructor(private readonly runner: RepositoryRunner) {}

  findById(id: RentalOrderId): Promise<RentalOrder | null> {
    return repositoryFindFirst(
      this.runner,
      (db) =>
        db.rentalOrder.findUnique({
          where: { id },
          include: RENTAL_ORDER_INCLUDE,
        }),
      { model: MODEL, operation: "findById" },
    ).then((record) => (record ? toRentalOrderDomain(record) : null));
  }

  findByOrderNumber(orderNumber: string): Promise<RentalOrder | null> {
    return repositoryFindFirst(
      this.runner,
      (db) =>
        db.rentalOrder.findFirst({
          where: { orderNumber },
          include: RENTAL_ORDER_INCLUDE,
        }),
      { model: MODEL, operation: "findByOrderNumber" },
    ).then((record) => (record ? toRentalOrderDomain(record) : null));
  }

  findAvailabilityCommitmentLines(
    params: FindAvailabilityCommitmentLinesParams,
  ): Promise<AvailabilityCommitmentLineProjection[]> {
    return repositoryFindMany(
      this.runner,
      (db) =>
        db.rentalOrderItem.findMany({
          where: {
            productId: params.productId,
            rentalOrder: {
              warehouseId: params.warehouseId,
              status: {
                in: [...AVAILABILITY_COMMITMENT_STATUSES],
              },
              ...(params.excludeRentalOrderId !== undefined
                ? { id: { not: params.excludeRentalOrderId } }
                : {}),
            },
          },
          select: {
            id: true,
            productId: true,
            reservedQuantity: true,
            eventStartDate: true,
            eventEndDate: true,
            product: {
              select: {
                name: true,
              },
            },
            rentalOrder: {
              select: {
                id: true,
                orderNumber: true,
                warehouseId: true,
                status: true,
              },
            },
            dispatchItems: {
              select: {
                quantity: true,
                ownedQuantity: true,
                externalQuantity: true,
                dispatch: {
                  select: {
                    status: true,
                  },
                },
              },
            },
            returnInspectionItems: {
              select: {
                returnedQuantity: true,
                ownedQuantity: true,
                externalQuantity: true,
                returnInspection: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        }),
      { model: "RentalOrderItem", operation: "findAvailabilityCommitmentLines" },
    ).then((rows) =>
      rows.map((row) => ({
        rentalOrderItemId: row.id,
        rentalOrderId: row.rentalOrder.id,
        orderNumber: row.rentalOrder.orderNumber,
        productId: row.productId as ProductId,
        productName: row.product.name,
        warehouseId: row.rentalOrder.warehouseId as WarehouseId,
        status: row.rentalOrder.status as RentalOrderStatus,
        reservedQuantity: row.reservedQuantity,
        eventStartDate: row.eventStartDate,
        eventEndDate: row.eventEndDate,
        dispatches: row.dispatchItems.map((item) => ({
          status: item.dispatch.status,
          quantity: item.quantity,
          ownedQuantity: item.ownedQuantity ?? item.quantity,
        })),
        returns: row.returnInspectionItems.map((item) => ({
          status: item.returnInspection.status,
          returnedQuantity: item.returnedQuantity,
          ownedReturnedQuantity: item.ownedQuantity ?? item.returnedQuantity,
        })),
      })),
    );
  }

  findPaged(
    query: RentalOrderListQuery,
  ): Promise<PaginatedResult<RentalOrder>> {
    const filter: Record<string, unknown> = {};

    if (query.status !== undefined) {
      filter.status = query.status;
    } else if (query.stage !== undefined) {
      filter.statusIn = RENTAL_ORDER_STAGE_STATUSES[query.stage];
    }

    if (query.returnBefore !== undefined) {
      filter.returnBefore = query.returnBefore;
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

    if (query.startFrom !== undefined) {
      filter.startFrom = query.startFrom;
    }

    if (query.startTo !== undefined) {
      filter.startTo = query.startTo;
    }

    if (query.ids !== undefined) {
      filter.ids = query.ids;
    }

    return runRepositoryPagedQuery(
      this.runner,
      {
        spec: createRepositoryQuerySpec({
          page: query.page,
          pageSize: query.pageSize,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
          filter: Object.keys(filter).length > 0 ? filter : undefined,
          search: query.search,
          searchFields: RENTAL_ORDER_SEARCH_FIELDS,
        }),
        searchFields: RENTAL_ORDER_SEARCH_FIELDS,
        mapFilter: mapRentalOrderFilter,
        mapSort: mapRentalOrderSort,
        handlers: {
          findMany: (db, args) =>
            db.rentalOrder.findMany({
              where: mergePrismaWhere(
                args.where,
                query.reservationStatus === undefined
                  ? undefined
                  : buildReservationWhere(query.reservationStatus, db.rentalOrderItem.fields.quantity),
              ),
              orderBy: args.orderBy,
              skip: args.skip,
              take: args.take,
              include: RENTAL_ORDER_INCLUDE,
            }),
          count: (db, args) =>
            db.rentalOrder.count({
              where: mergePrismaWhere(
                args.where,
                query.reservationStatus === undefined
                  ? undefined
                  : buildReservationWhere(query.reservationStatus, db.rentalOrderItem.fields.quantity),
              ),
            }),
        },
        meta: { model: MODEL, operation: "findPaged" },
      },
    ).then((result) => {
      try {
        return {
          items: result.items.map(toRentalOrderDomain),
          meta: result.meta,
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to map rental orders";
        throw new Error(`Rental order list mapping failed: ${message}`);
      }
    });
  }

  create(data: CreateRentalOrderData): Promise<RentalOrder> {
    return repositoryCreate(
      this.runner,
      (db) =>
        db.rentalOrder.create({
          data: toRentalOrderCreateInput(data),
          include: RENTAL_ORDER_INCLUDE,
        }),
      { model: MODEL, operation: "create" },
    ).then(toRentalOrderDomain);
  }

  async update(
    id: RentalOrderId,
    data: UpdateRentalOrderData,
  ): Promise<RentalOrder> {
    const existing = await this.findById(id);

    if (existing === null) {
      throw new Error("Rental order not found");
    }

    return repositoryUpdate(
      this.runner,
      (db) =>
        db.rentalOrder.update({
          where: { id },
          data: toRentalOrderUpdateInput(data, existing),
          include: RENTAL_ORDER_INCLUDE,
        }),
      { model: MODEL, operation: "update" },
    ).then(toRentalOrderDomain);
  }

  updateReserve(
    id: RentalOrderId,
    data: UpdateRentalOrderReserveData,
  ): Promise<RentalOrder | null> {
    return this.runner.run(
      async (db) => {
        // Only one concurrent reserve claim can win while status is CONFIRMED.
        const claimed = await db.rentalOrder.updateMany({
          where: {
            id,
            status: "CONFIRMED",
          },
          data: {
            status: data.status,
          },
        });

        if (claimed.count !== 1) {
          return null;
        }

        const record = await db.rentalOrder.update({
          where: { id },
          data: toRentalOrderReserveUpdateInput(data),
          include: RENTAL_ORDER_INCLUDE,
        });

        return toRentalOrderDomain(record);
      },
      { model: MODEL, operation: "updateReserve" },
    );
  }

  cancelIfCancellable(id: RentalOrderId): Promise<RentalOrder | null> {
    return this.runner.run(
      async (db) => {
        const claimed = await db.rentalOrder.updateMany({
          where: {
            id,
            status: {
              in: ["DRAFT", "CONFIRMED", "RESERVED"],
            },
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (claimed.count !== 1) {
          return null;
        }

        const record = await db.rentalOrder.findUnique({
          where: { id },
          include: RENTAL_ORDER_INCLUDE,
        });

        return record === null ? null : toRentalOrderDomain(record);
      },
      { model: MODEL, operation: "cancelIfCancellable" },
    );
  }

  clearReservedQuantities(id: RentalOrderId): Promise<RentalOrder> {
    return this.runner.run(
      async (db) => {
        const existing = await db.rentalOrder.findUnique({
          where: { id },
          include: RENTAL_ORDER_INCLUDE,
        });

        if (existing === null) {
          throw new Error("Rental order not found");
        }

        const record = await db.rentalOrder.update({
          where: { id },
          data: {
            items: {
              update: existing.items.map((item) => ({
                where: { id: item.id },
                data: { reservedQuantity: 0 },
              })),
            },
          },
          include: RENTAL_ORDER_INCLUDE,
        });

        return toRentalOrderDomain(record);
      },
      { model: MODEL, operation: "clearReservedQuantities" },
    );
  }

  updateStatus(
    id: RentalOrderId,
    status: RentalOrder["status"],
  ): Promise<RentalOrder> {
    return repositoryUpdate(
      this.runner,
      (db) =>
        db.rentalOrder.update({
          where: { id },
          data: { status },
          include: RENTAL_ORDER_INCLUDE,
        }),
      { model: MODEL, operation: "updateStatus" },
    ).then(toRentalOrderDomain);
  }

  claimStatusTransition(
    id: RentalOrderId,
    expected: RentalOrder["status"] | ReadonlyArray<RentalOrder["status"]>,
    next: RentalOrder["status"],
  ): Promise<RentalOrder | null> {
    return this.runner.run(
      async (db) => {
        // Phase 29 (F-08): expected-status predicate is the concurrency authority.
        const expectedList = Array.isArray(expected)
          ? [...expected]
          : [expected];

        const claimed = await db.rentalOrder.updateMany({
          where: {
            id,
            status: { in: expectedList },
          },
          data: { status: next },
        });

        if (claimed.count !== 1) {
          return null;
        }

        const record = await db.rentalOrder.findUnique({
          where: { id },
          include: RENTAL_ORDER_INCLUDE,
        });

        return record === null ? null : toRentalOrderDomain(record);
      },
      { model: MODEL, operation: "claimStatusTransition" },
    );
  }

  lockForDispatchClaim(id: RentalOrderId): Promise<void> {
    return this.runner.run(
      async (db) => {
        const rows = await db.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "rental_orders" WHERE id = ${id} FOR UPDATE
        `;

        if (rows.length === 0) {
          throw new Error("Rental order not found");
        }
      },
      { model: MODEL, operation: "lockForDispatchClaim" },
    );
  }

  lockForReserveCommand(id: RentalOrderId): Promise<void> {
    return this.runner.run(
      async (db) => {
        const rows = await db.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "rental_orders" WHERE id = ${id} FOR UPDATE
        `;

        if (rows.length === 0) {
          throw new Error("Rental order not found");
        }
      },
      { model: MODEL, operation: "lockForReserveCommand" },
    );
  }

  lockForInvoiceCommand(id: RentalOrderId): Promise<void> {
    return this.runner.run(
      async (db) => {
        const rows = await db.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "rental_orders" WHERE id = ${id} FOR UPDATE
        `;

        if (rows.length === 0) {
          throw new Error("Rental order not found");
        }
      },
      { model: MODEL, operation: "lockForInvoiceCommand" },
    );
  }

  findSummaryStats(
    query: RentalOrderSummaryQuery,
  ): Promise<RentalOrderSummaryResult> {
    const where = buildRentalOrderSummaryWhere(query);

    return this.runner.run(
      async (db) => {
        // Sums are done by the database, one row per order (QA huge-data run:
        // loading every order with every line took 47 s and then failed on
        // 10,000 orders). Each order becomes one summed line; a line is never
        // reserved past its quantity, so "every line fully reserved" equals
        // "reserved total >= ordered total", and the money is the same.
        const [orders, statusGroups, lineSums] = await Promise.all([
          db.rentalOrder.findMany({ where, select: { id: true, status: true } }),
          db.rentalOrder.groupBy({
            by: ["status"],
            where,
            _count: { _all: true },
          }),
          db.rentalOrderItem.groupBy({
            by: ["rentalOrderId"],
            where: { rentalOrder: where },
            _sum: { quantity: true, reservedQuantity: true, lineTotal: true },
          }),
        ]);
        const totalOrders = orders.length;
        const sumsByOrder = new Map(lineSums.map((row) => [row.rentalOrderId, row._sum]));

        const computed = computeRentalOrderSummaryResult(
          orders.map((order) => {
            const sums = sumsByOrder.get(order.id);
            const quantity = sums?.quantity ?? 0;
            if (sums === undefined || quantity <= 0) {
              return { status: order.status, items: [] };
            }
            const lineTotal = Number(sums.lineTotal?.toString() ?? 0);
            return {
              status: order.status,
              items: [
                {
                  quantity,
                  dailyRate: lineTotal / quantity,
                  numberOfDays: 1,
                  reservedQuantity: sums.reservedQuantity ?? 0,
                },
              ],
            };
          }),
        );
        computed.stats.totalRevenue = Math.round(computed.stats.totalRevenue * 100) / 100;

        const statusCounts: RentalOrderSummaryResult["statusCounts"] = {
          all: totalOrders,
          ...Object.fromEntries(
            RENTAL_ORDER_STATUSES.map((status) => [status, 0]),
          ),
        } as RentalOrderSummaryResult["statusCounts"];

        for (const group of statusGroups) {
          statusCounts[group.status] = group._count._all;
        }

        return {
          stats: computed.stats,
          statusCounts,
          reservationStatusCounts: computed.reservationStatusCounts,
        };
      },
      { model: MODEL, operation: "findSummaryStats" },
    );
  }
}
