import { deriveReservationStatus } from "@/modules/rental-order/domain/rental-order-summary.rules";
import { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import type { RentalOrderListQuery } from "@/modules/rental-order/domain/rental-order-list.query";
import type { RentalOrderSummaryQuery } from "@/modules/rental-order/domain/rental-order-summary.query";
import {
  computeRentalOrderSummaryResult,
  filterRentalOrdersForSummary,
} from "@/modules/rental-order/domain/rental-order-summary.rules";
import type {
  AvailabilityCommitmentLineProjection,
  FindAvailabilityCommitmentLinesParams,
} from "@/modules/rental-order/domain/rental-order.availability.projection";
import { AVAILABILITY_COMMITMENT_STATUSES } from "@/modules/rental-order/domain/rental-order.availability.rules";
import type { IRentalOrderRepository } from "@/modules/rental-order/domain/rental-order.repository.interface";
import type {
  CreateRentalOrderData,
  UpdateRentalOrderData,
  UpdateRentalOrderReserveData,
} from "@/modules/rental-order/domain/rental-order.types";
import type { RentalOrderId } from "@/shared/domain/ids";
import type { PaginatedResult } from "@/shared/domain/pagination";

import { acquireDispatchClaimLock } from "@/modules/dispatch/infrastructure/dispatch-claim-lock";
import { acquireInvoiceCommandLock } from "@/modules/rental-order/infrastructure/invoice-command-lock";
import { acquireReserveCommandLock } from "@/modules/rental-order/infrastructure/reserve-command-lock";

import { buildRentalOrderEntity } from "./rental-order.fixtures";

interface StoredRentalOrder {
  record: ReturnType<RentalOrder["toProps"]>;
}

export class InMemoryRentalOrderRepository implements IRentalOrderRepository {
  private readonly store = new Map<string, StoredRentalOrder>();
  private availabilityLines: AvailabilityCommitmentLineProjection[] = [];

  snapshot(): Map<string, StoredRentalOrder> {
    return new Map(
      Array.from(this.store.entries()).map(([id, value]) => [
        id,
        { record: structuredClone(value.record) },
      ]),
    );
  }

  restore(snapshot: Map<string, StoredRentalOrder>): void {
    this.store.clear();
    for (const [id, value] of snapshot.entries()) {
      this.store.set(id, { record: structuredClone(value.record) });
    }
  }

  seed(orders: RentalOrder[]): void {
    this.store.clear();
    for (const order of orders) {
      const props = order.toProps();
      this.store.set(props.id, { record: props });
    }
  }

  seedAvailabilityCommitmentLines(
    lines: AvailabilityCommitmentLineProjection[],
  ): void {
    this.availabilityLines = lines.map((line) => structuredClone(line));
  }

  findById(id: RentalOrderId): Promise<RentalOrder | null> {
    const stored = this.store.get(id);
    return Promise.resolve(
      stored ? RentalOrder.reconstitute(stored.record) : null,
    );
  }

  findByOrderNumber(orderNumber: string): Promise<RentalOrder | null> {
    for (const stored of this.store.values()) {
      if (stored.record.orderNumber === orderNumber) {
        return Promise.resolve(RentalOrder.reconstitute(stored.record));
      }
    }

    return Promise.resolve(null);
  }

  findAvailabilityCommitmentLines(
    params: FindAvailabilityCommitmentLinesParams,
  ): Promise<AvailabilityCommitmentLineProjection[]> {
    const allowed = new Set<string>(AVAILABILITY_COMMITMENT_STATUSES);
    const storeOrderIds = new Set(this.store.keys());

    const fromStore: AvailabilityCommitmentLineProjection[] = [];

    for (const stored of this.store.values()) {
      const order = stored.record;

      if (!allowed.has(order.status)) {
        continue;
      }

      if (order.warehouseId !== params.warehouseId) {
        continue;
      }

      if (
        params.excludeRentalOrderId !== undefined &&
        order.id === params.excludeRentalOrderId
      ) {
        continue;
      }

      for (const item of order.items) {
        if (item.productId !== params.productId) {
          continue;
        }

        fromStore.push({
          rentalOrderItemId: item.id,
          rentalOrderId: order.id,
          orderNumber: order.orderNumber,
          productId: item.productId,
          warehouseId: order.warehouseId,
          status: order.status,
          reservedQuantity: item.reservedQuantity,
          eventStartDate: item.startDate,
          eventEndDate: item.endDate,
          dispatches: [],
          returns: [],
        });
      }
    }

    const fromSeed = this.availabilityLines
      .filter(
        (line) =>
          line.productId === params.productId &&
          line.warehouseId === params.warehouseId &&
          allowed.has(line.status) &&
          (params.excludeRentalOrderId === undefined ||
            line.rentalOrderId !== params.excludeRentalOrderId) &&
          !storeOrderIds.has(line.rentalOrderId),
      )
      .map((line) => structuredClone(line));

    return Promise.resolve([...fromStore, ...fromSeed]);
  }

  async findPaged(
    query: RentalOrderListQuery,
  ): Promise<PaginatedResult<RentalOrder>> {
    let items = Array.from(this.store.values()).map((stored) =>
      RentalOrder.reconstitute(stored.record),
    );

    if (query.status !== undefined) {
      items = items.filter((item) => item.status === query.status);
    }

    if (query.reservationStatus !== undefined) {
      items = items.filter((item) => deriveReservationStatus(item) === query.reservationStatus);
    }

    if (query.customerId !== undefined) {
      items = items.filter((item) => item.customerId === query.customerId);
    }

    if (query.warehouseId !== undefined) {
      items = items.filter((item) => item.warehouseId === query.warehouseId);
    }

    if (query.eventFrom !== undefined) {
      const eventFrom = query.eventFrom;
      items = items.filter((item) => item.endDate.getTime() >= eventFrom.getTime());
    }

    if (query.eventTo !== undefined) {
      const eventTo = query.eventTo;
      items = items.filter((item) => item.startDate.getTime() <= eventTo.getTime());
    }

    if (query.startFrom !== undefined) {
      const startFrom = query.startFrom;
      items = items.filter((item) => item.startDate.getTime() >= startFrom.getTime());
    }

    if (query.startTo !== undefined) {
      const startTo = query.startTo;
      items = items.filter((item) => item.startDate.getTime() <= startTo.getTime());
    }

    if (query.search) {
      const term = query.search.toLowerCase();
      items = items.filter(
        (item) =>
          item.orderNumber.toLowerCase().includes(term) ||
          (item.remarks?.toLowerCase().includes(term) ?? false),
      );
    }

    if (query.sortBy) {
      const direction = query.sortOrder === "desc" ? -1 : 1;
      items.sort((left, right) => {
        const leftValue = String(
          left[query.sortBy as keyof RentalOrder] ?? "",
        ).toLowerCase();
        const rightValue = String(
          right[query.sortBy as keyof RentalOrder] ?? "",
        ).toLowerCase();

        return leftValue.localeCompare(rightValue) * direction;
      });
    }

    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    const pagedItems = items.slice(start, start + query.pageSize);

    return {
      items: pagedItems,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: query.pageSize > 0 ? Math.ceil(total / query.pageSize) : 0,
      },
    };
  }

  findSummaryStats(query: RentalOrderSummaryQuery) {
    const items = filterRentalOrdersForSummary(
      Array.from(this.store.values()).map((stored) =>
        RentalOrder.reconstitute(stored.record),
      ),
      query,
    );

    return Promise.resolve(computeRentalOrderSummaryResult(items));
  }

  async create(data: CreateRentalOrderData): Promise<RentalOrder> {
    const normalized = RentalOrder.create(data);
    const now = new Date();
    const id = data.id ?? (crypto.randomUUID() as RentalOrderId);

    const order = RentalOrder.reconstitute({
      id,
      ...normalized,
      status: "DRAFT",
      items: normalized.items.map((item) => ({
        ...item,
        id: crypto.randomUUID(),
      })),
      createdAt: now,
      updatedAt: now,
    });

    this.store.set(id, { record: order.toProps() });
    return order;
  }

  async update(
    id: RentalOrderId,
    data: UpdateRentalOrderData,
  ): Promise<RentalOrder> {
    const existing = this.store.get(id);

    if (!existing) {
      throw new Error("Rental order not found");
    }

    const updatedItems =
      data.items !== undefined
        ? RentalOrder.create({
            orderNumber: existing.record.orderNumber,
            customerId: data.customerId ?? existing.record.customerId,
            warehouseId: data.warehouseId ?? existing.record.warehouseId,
            startDate: data.startDate ?? existing.record.startDate,
            endDate: data.endDate ?? existing.record.endDate,
            remarks:
              data.remarks !== undefined
                ? data.remarks
                : existing.record.remarks,
            items: data.items,
            createdById: existing.record.createdById,
          }).items.map((item) => ({
            ...item,
            id: crypto.randomUUID(),
          }))
        : existing.record.items;

    const updated = RentalOrder.reconstitute({
      ...existing.record,
      customerId: data.customerId ?? existing.record.customerId,
      warehouseId: data.warehouseId ?? existing.record.warehouseId,
      startDate: data.startDate ?? existing.record.startDate,
      endDate: data.endDate ?? existing.record.endDate,
      remarks:
        data.remarks !== undefined ? data.remarks : existing.record.remarks,
      items: updatedItems,
      updatedAt: new Date(),
    });

    this.store.set(id, { record: updated.toProps() });
    return updated;
  }

  async updateReserve(
    id: RentalOrderId,
    data: UpdateRentalOrderReserveData,
  ): Promise<RentalOrder | null> {
    const existing = this.store.get(id);

    if (!existing || existing.record.status !== "CONFIRMED") {
      return null;
    }

    const reserveMap = new Map(
      data.items.map((item) => [item.id, item.reservedQuantity]),
    );

    const updated = RentalOrder.reconstitute({
      ...existing.record,
      status: data.status,
      items: existing.record.items.map((item) => ({
        ...item,
        reservedQuantity: reserveMap.get(item.id) ?? item.reservedQuantity,
      })),
      updatedAt: new Date(),
    });

    this.store.set(id, { record: updated.toProps() });
    return updated;
  }

  async cancelIfCancellable(id: RentalOrderId): Promise<RentalOrder | null> {
    const existing = this.store.get(id);

    if (
      !existing ||
      (existing.record.status !== "DRAFT" &&
        existing.record.status !== "CONFIRMED" &&
        existing.record.status !== "RESERVED")
    ) {
      return null;
    }

    const updated = RentalOrder.reconstitute({
      ...existing.record,
      status: "CANCELLED",
      updatedAt: new Date(),
    });

    this.store.set(id, { record: updated.toProps() });
    return updated;
  }

  async clearReservedQuantities(id: RentalOrderId): Promise<RentalOrder> {
    const existing = this.store.get(id);

    if (!existing) {
      throw new Error("Rental order not found");
    }

    const updated = RentalOrder.reconstitute({
      ...existing.record,
      items: existing.record.items.map((item) => ({
        ...item,
        reservedQuantity: 0,
      })),
      updatedAt: new Date(),
    });

    this.store.set(id, { record: updated.toProps() });
    return updated;
  }

  async updateStatus(
    id: RentalOrderId,
    status: RentalOrder["status"],
  ): Promise<RentalOrder> {
    const existing = this.store.get(id);

    if (!existing) {
      throw new Error("Rental order not found");
    }

    const updated = RentalOrder.reconstitute({
      ...existing.record,
      status,
      updatedAt: new Date(),
    });

    this.store.set(id, { record: updated.toProps() });
    return updated;
  }

  /**
   * Phase 29 (F-08): mirrors production atomic status-claim semantics.
   */
  async claimStatusTransition(
    id: RentalOrderId,
    expected: RentalOrder["status"] | ReadonlyArray<RentalOrder["status"]>,
    next: RentalOrder["status"],
  ): Promise<RentalOrder | null> {
    const existing = this.store.get(id);

    if (!existing) {
      return null;
    }

    const expectedList = Array.isArray(expected) ? expected : [expected];
    if (!expectedList.includes(existing.record.status)) {
      return null;
    }

    return this.updateStatus(id, next);
  }

  async lockForDispatchClaim(id: RentalOrderId): Promise<void> {
    if (!this.store.has(id)) {
      throw new Error("Rental order not found");
    }

    await acquireDispatchClaimLock(id);
  }

  async lockForReserveCommand(id: RentalOrderId): Promise<void> {
    if (!this.store.has(id)) {
      throw new Error("Rental order not found");
    }

    await acquireReserveCommandLock(id);
  }

  async lockForInvoiceCommand(id: RentalOrderId): Promise<void> {
    if (!this.store.has(id)) {
      throw new Error("Rental order not found");
    }

    await acquireInvoiceCommandLock(id);
  }

  count(): number {
    return this.store.size;
  }
}

export function createSeededRentalOrderRepository(
  orders: RentalOrder[] = [buildRentalOrderEntity()],
): InMemoryRentalOrderRepository {
  const repository = new InMemoryRentalOrderRepository();
  repository.seed(orders);
  return repository;
}
