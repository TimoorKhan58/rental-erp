import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import { PurchaseOrder } from "@/modules/procurement/domain/purchase-order.entity";
import {
  PurchaseOrderInvariantError,
} from "@/modules/procurement/domain/purchase-order.errors";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { PurchaseOrderDto } from "../dtos/purchase-order.dto";
import {
  toCreatePurchaseOrderData,
  toPurchaseOrderDto,
  toPurchaseOrderId,
} from "../mappers/purchase-order.mapper";
import {
  CreatePurchaseOrderSchema,
  type CreatePurchaseOrderInput,
} from "../schemas/purchase-order.schemas";
import { toPurchaseOrderAuditValues } from "./purchase-order-audit.mapper";
import {
  PURCHASE_ORDER_ENTITY_NAME,
  PURCHASE_ORDER_MODULE,
} from "./purchase-order-service.constants";
import type { IPurchaseOrderTransactionRunner } from "./purchase-order-transaction.runner";

const text = (value: string | null | undefined) => value?.trim() ?? "";
const day = (value: Date | null | undefined) => value?.toISOString().slice(0, 10) ?? "";

/** Whether the saved purchase is what the form sends now. */
function sameContent(saved: PurchaseOrder, sent: CreatePurchaseOrderInput): boolean {
  return (
    (sent.poNumber === undefined || text(sent.poNumber) === saved.poNumber) &&
    sent.supplierId === saved.supplierId &&
    sent.warehouseId === saved.warehouseId &&
    day(sent.orderDate) === day(saved.orderDate) &&
    day(sent.expectedDate) === day(saved.expectedDate) &&
    text(sent.remarks) === text(saved.remarks) &&
    sent.items.length === saved.items.length &&
    sent.items.every((item) =>
      saved.items.some(
        (line) =>
          item.productId === line.productId &&
          item.quantity === line.quantity &&
          item.unitCost.toFixed(2) === line.unitCost.toFixed(2),
      ),
    )
  );
}

export class CreatePurchaseOrderService {
  constructor(
    private readonly transactionRunner: IPurchaseOrderTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(input: CreatePurchaseOrderInput): Promise<PurchaseOrderDto> {
    const data = parseRequest(CreatePurchaseOrderSchema, input);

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
   * The purchase an earlier try of this save already stored, or null. If it
   * differs from what is sent now, it is refused rather than answered as if
   * the new details were saved.
   */
  private async findEarlierSave(data: CreatePurchaseOrderInput): Promise<PurchaseOrderDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ purchaseOrderRepository }) => {
      const saved = await purchaseOrderRepository.findById(toPurchaseOrderId(id));
      if (saved === null) {
        return null;
      }

      if (saved.status === "CANCELLED" || !sameContent(saved, data)) {
        throw new ConflictError({
          message: `This purchase was already saved as ${saved.poNumber}. Your latest changes are not in it.`,
          details: { savedId: saved.id, poNumber: saved.poNumber },
        });
      }

      return toPurchaseOrderDto(saved);
    });
  }

  private async create(data: CreatePurchaseOrderInput): Promise<PurchaseOrderDto> {
    const poNumber = await resolveDocumentCode(
      this.numberSequences,
      "PURCHASE_ORDER",
      data.poNumber,
    );
    const createData = toCreatePurchaseOrderData({ ...data, poNumber });

    try {
      PurchaseOrder.create(createData);
    } catch (error) {
      if (error instanceof PurchaseOrderInvariantError) {
        throw new UnprocessableError({
          message: error.message,
          details: { field: error.field },
        });
      }

      throw error;
    }

    return this.transactionRunner.run(async ({ purchaseOrderRepository, auditLogger }) => {
      const existing = await purchaseOrderRepository.findByPoNumber(
        createData.poNumber,
      );

      if (existing !== null) {
        throw new ConflictError({
          message: "PO number already exists",
          details: { poNumber: createData.poNumber },
        });
      }

      const order = await purchaseOrderRepository.create(createData);

      await auditLogger.log({
        module: PURCHASE_ORDER_MODULE,
        entityName: PURCHASE_ORDER_ENTITY_NAME,
        recordId: order.id,
        action: "CREATE",
        status: "SUCCESS",
        newValues: toPurchaseOrderAuditValues(order),
      });

      return toPurchaseOrderDto(order);
    });
  }
}
