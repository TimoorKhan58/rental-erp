import { getBusinessToday } from "@/shared/infrastructure/time";
import { postPurchaseReceivedJournal } from "@/modules/accounting/application/services/operational-journal-posting.service";
import { toUserId } from "@/modules/accounting/application/mappers/journal-entry.mapper";
import type { PurchaseOrder } from "@/modules/procurement/domain/purchase-order.entity";
import { PURCHASE_ORDER_REFERENCE_TYPE } from "@/modules/procurement/domain/purchase-order.constants";
import {
  PurchaseOrderInvalidReceiveError,
  PurchaseOrderInvalidStatusError,
} from "@/modules/procurement/domain/purchase-order.errors";
import { executeCreateStockMovementInScope } from "@/modules/stock-movement/application/services/create-stock-movement-in-scope";
import { toStockMovementId } from "@/modules/stock-movement/application/mappers/stock-movement.mapper";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { PurchaseOrderDto } from "../dtos/purchase-order.dto";
import {
  toProductId,
  toPurchaseOrderDto,
  toPurchaseOrderId,
} from "../mappers/purchase-order.mapper";
import {
  PurchaseOrderIdParamSchema,
  ReceivePurchaseOrderSchema,
  type PurchaseOrderIdParamInput,
  type ReceivePurchaseOrderInput,
} from "../schemas/purchase-order.schemas";
import { toPurchaseOrderAuditValues } from "./purchase-order-audit.mapper";
import {
  PURCHASE_ORDER_ENTITY_NAME,
  PURCHASE_ORDER_MODULE,
} from "./purchase-order-service.constants";
import type {
  IPurchaseOrderTransactionRunner,
  PurchaseOrderWriteScope,
} from "./purchase-order-transaction.runner";
import { receiptMovementId } from "./receipt-movement-id";

export class ReceivePurchaseOrderService {
  constructor(
    private readonly transactionRunner: IPurchaseOrderTransactionRunner,
  ) {}

  async execute(
    params: PurchaseOrderIdParamInput,
    input: ReceivePurchaseOrderInput,
  ): Promise<PurchaseOrderDto> {
    const { id } = parseRequest(PurchaseOrderIdParamSchema, params);
    const data = parseRequest(ReceivePurchaseOrderSchema, input);

    return this.transactionRunner.run(
      async ({
        purchaseOrderRepository,
        inventoryRepository,
        stockMovementRepository,
        accountRepository,
        journalEntryRepository,
        auditLogger,
        userId,
      }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to receive purchase order",
          });
        }

        // One receive, approval, cancellation or edit at a time: two receives
        // reading the same "still to come" would both add to stock.
        await purchaseOrderRepository.lockForChange(toPurchaseOrderId(id));

        const existing = await purchaseOrderRepository.findById(
          toPurchaseOrderId(id),
        );

        if (existing === null) {
          throw new NotFoundError({
            message: "Purchase order not found",
            details: { id },
          });
        }

        if (
          await this.wasReceivedEarlier(existing, data, stockMovementRepository, userId)
        ) {
          return toPurchaseOrderDto(existing);
        }

        let receivedOrder;

        try {
          receivedOrder = existing.withReceived(
            data.items.map((item) => ({
              productId: toProductId(item.productId),
              quantity: item.quantity,
            })),
          );
        } catch (error) {
          if (
            error instanceof PurchaseOrderInvalidStatusError ||
            error instanceof PurchaseOrderInvalidReceiveError
          ) {
            throw new UnprocessableError({
              message: error.message,
              details:
                error instanceof PurchaseOrderInvalidReceiveError &&
                error.productId !== undefined
                  ? { productId: error.productId }
                  : undefined,
            });
          }

          throw error;
        }

        const previousValues = toPurchaseOrderAuditValues(existing);
        const updated = await purchaseOrderRepository.updateReceive(
          existing.id,
          {
            status: receivedOrder.status,
            items: receivedOrder.items.map((item) => ({
              id: item.id,
              receivedQuantity: item.receivedQuantity,
            })),
          },
        );

        const movementIdFor = receiptMovementIds(data.receiptId);

        for (const receiveItem of data.items) {
          const productId = toProductId(receiveItem.productId);
          let inventory = await inventoryRepository.findByProductAndWarehouse(
            productId,
            existing.warehouseId,
          );

          if (inventory === null) {
            // Auto-create a baseline inventory record so first-time procurement
            // receipts can post stock movement without a manual inventory setup step.
            inventory = await inventoryRepository.create({
              productId,
              warehouseId: existing.warehouseId,
              quantityOnHand: 0,
              reservedQuantity: 0,
              minimumStock: 0,
              maximumStock: null,
              isActive: true,
            });
          }

          await executeCreateStockMovementInScope(
            {
              stockMovementRepository,
              inventoryRepository,
              auditLogger,
              userId,
            },
            {
              inventoryId: inventory.id,
              id: movementIdFor(receiveItem.productId),
              movementType: "IN",
              quantity: receiveItem.quantity,
              referenceType: PURCHASE_ORDER_REFERENCE_TYPE,
              referenceId: existing.id,
              remarks: `Received from PO ${existing.poNumber}`,
            },
          );
        }

        // Books: the delivered items are equipment we now own, owed to the
        // supplier until paid (2026-11-19 audit; purchases were not posted).
        const costByProduct = new Map(existing.items.map((item) => [String(item.productId), item.unitCost]));
        const receivedValue = data.items.reduce(
          (total, item) => total + item.quantity * (costByProduct.get(item.productId) ?? 0),
          0,
        );
        await postPurchaseReceivedJournal(
          { accountRepository, journalEntryRepository, userId: toUserId(userId) },
          {
            purchaseOrderId: existing.id,
            poNumber: existing.poNumber,
            receivedDate: await getBusinessToday(),
            amount: Math.round(receivedValue * 100) / 100,
          },
        );

        await auditLogger.log({
          module: PURCHASE_ORDER_MODULE,
          entityName: PURCHASE_ORDER_ENTITY_NAME,
          recordId: updated.id,
          action: "UPDATE",
          status: "SUCCESS",
          oldValues: previousValues,
          newValues: toPurchaseOrderAuditValues(updated),
        });

        return toPurchaseOrderDto(updated);
      },
    );
  }

  /**
   * Whether an earlier try of this receive already added these goods. Refused
   * when the quantities differ, rather than answered as if they were added.
   */
  private async wasReceivedEarlier(
    order: PurchaseOrder,
    data: ReceivePurchaseOrderInput,
    stockMovementRepository: PurchaseOrderWriteScope["stockMovementRepository"],
    userId: string,
  ): Promise<boolean> {
    const { receiptId } = data;
    if (receiptId === undefined) {
      return false;
    }

    const products = new Set<string>([
      ...order.items.map((item) => String(item.productId)),
      ...data.items.map((item) => item.productId),
    ]);
    let found = false;
    let same = true;

    for (const productId of products) {
      const movement = await stockMovementRepository.findById(
        toStockMovementId(receiptMovementId(receiptId, productId)),
      );
      const sent = data.items
        .filter((item) => item.productId === productId)
        .reduce((total, item) => total + item.quantity, 0);
      found ||= movement !== null;
      same &&=
        (movement?.quantity ?? 0) === sent &&
        (movement === null ||
          (movement.referenceId === order.id && movement.createdById === userId));
    }

    if (found && !same) {
      throw new ConflictError({
        message: `Goods for ${order.poNumber} were already received by an earlier try. Nothing was added now. Check what is still to come.`,
        details: { savedId: order.id, poNumber: order.poNumber },
      });
    }
    return found;
  }
}

/** The receipt's stock movement id for a product, or undefined without a receipt id. */
function receiptMovementIds(receiptId: string | undefined) {
  const used = new Set<string>();
  return (productId: string) => {
    if (receiptId === undefined || used.has(productId)) {
      return undefined;
    }
    used.add(productId);
    return toStockMovementId(receiptMovementId(receiptId, productId));
  };
}
