import { getBusinessToday } from "@/shared/infrastructure/time";
import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import type { CreateRentalOrderData } from "@/modules/rental-order/domain/rental-order.types";
import { RentalOrderInvariantError } from "@/modules/rental-order/domain/rental-order.errors";
import { assertStartNotInPast } from "@/modules/rental-order/domain/rental-order.rules";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { RentalOrderDto } from "../dtos/rental-order.dto";
import {
  toCreateRentalOrderData,
  toRentalOrderDto,
  toRentalOrderId,
  toUserId,
} from "../mappers/rental-order.mapper";
import {
  CreateRentalOrderSchema,
  type CreateRentalOrderInput,
} from "../schemas/rental-order.schemas";
import { toRentalOrderAuditValues } from "./rental-order-audit.mapper";
import {
  RENTAL_ORDER_ENTITY_NAME,
  RENTAL_ORDER_MODULE,
} from "./rental-order-service.constants";
import type { IRentalOrderTransactionRunner } from "./rental-order-transaction.runner";
import { assertBookable } from "./assert-bookable";

/** Everything the form can set, in one comparable form (line order ignored). */
function orderContent(order: Pick<CreateRentalOrderData, "customerId" | "warehouseId" | "remarks" | "items">) {
  return JSON.stringify([
    order.customerId,
    order.warehouseId,
    order.remarks ?? "",
    order.items
      .map((item) =>
        JSON.stringify([
          item.productId,
          item.quantity,
          // Stored with two decimals.
          item.dailyRate.toFixed(2),
          item.startDate?.toISOString().slice(0, 10),
          item.endDate?.toISOString().slice(0, 10),
        ]),
      )
      .sort(),
  ]);
}

export class CreateRentalOrderService {
  constructor(
    private readonly transactionRunner: IRentalOrderTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: CreateRentalOrderInput): Promise<RentalOrderDto> {
    const data = parseRequest(CreateRentalOrderSchema, input);

    const saved = await this.findEarlierSave(data);
    if (saved !== null) {
      return saved;
    }

    try {
      return await this.create(data);
    } catch (error) {
      // The same save may have finished while this one was running: the id is
      // the primary key, so only one of them can be stored.
      const savedMeanwhile = await this.findEarlierSave(data);
      if (savedMeanwhile !== null) {
        return savedMeanwhile;
      }
      throw error;
    }
  }

  /**
   * The order an earlier try of this save already stored, or null. If what was
   * stored differs from what is sent now, the change is refused rather than
   * dropped without a word.
   */
  private async findEarlierSave(data: CreateRentalOrderInput): Promise<RentalOrderDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ rentalOrderRepository, userId }) => {
      const order = await rentalOrderRepository.findById(toRentalOrderId(id));
      // Only the person who saved it is retrying; anyone else gets a plain conflict.
      if (order === null || userId === undefined || order.createdById !== userId) {
        return null;
      }

      const sent = RentalOrder.create(
        toCreateRentalOrderData({ ...data, orderNumber: order.orderNumber }, toUserId(userId)),
      );
      if (orderContent(order) !== orderContent(sent)) {
        throw new ConflictError({
          message: `This order was already saved as ${order.orderNumber}. Your latest changes are not in it.`,
          details: { savedOrderId: order.id, orderNumber: order.orderNumber },
        });
      }

      return toRentalOrderDto(order);
    });
  }

  private async create(data: CreateRentalOrderInput): Promise<RentalOrderDto> {

    // Checked before an order number is consumed so a rejected booking
    // leaves no gap in the sequence.
    try {
      assertStartNotInPast(
        [data.startDate, ...data.items.map((item) => item.startDate ?? data.startDate)],
        // "Today" in the business's own time zone (SaaS phase 4a).
        await getBusinessToday(this.now()),
      );
    } catch (error) {
      if (error instanceof RentalOrderInvariantError) {
        throw new UnprocessableError({
          message: error.message,
          details: { field: error.field },
        });
      }

      throw error;
    }

    const orderNumber = await resolveDocumentCode(
      this.numberSequences,
      "RENTAL_ORDER",
      data.orderNumber,
    );

    return this.transactionRunner.run(
      async ({ rentalOrderRepository, auditLogger, userId, db }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create rental order",
          });
        }

        await assertBookable(db, {
          customerId: data.customerId,
          productIds: data.items.map((item) => item.productId),
        });

        const createData = toCreateRentalOrderData(
          { ...data, orderNumber },
          toUserId(userId),
        );

        try {
          RentalOrder.create(createData);
        } catch (error) {
          if (error instanceof RentalOrderInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          throw error;
        }

        const existing = await rentalOrderRepository.findByOrderNumber(
          createData.orderNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Order number already exists",
            details: { orderNumber: createData.orderNumber },
          });
        }

        const order = await rentalOrderRepository.create(createData);

        await auditLogger.log({
          module: RENTAL_ORDER_MODULE,
          entityName: RENTAL_ORDER_ENTITY_NAME,
          recordId: order.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toRentalOrderAuditValues(order),
        });

        return toRentalOrderDto(order);
      },
    );
  }
}
