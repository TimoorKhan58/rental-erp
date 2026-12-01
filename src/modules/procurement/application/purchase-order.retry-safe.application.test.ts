import { describe, expect, it } from "vitest";

import { CreatePurchaseOrderService } from "@/modules/procurement/application/services/create-purchase-order.service";
import { ReceivePurchaseOrderService } from "@/modules/procurement/application/services/receive-purchase-order.service";
import { receiptMovementId } from "@/modules/procurement/application/services/receipt-movement-id";
import type { CreatePurchaseOrderInput } from "@/modules/procurement/application/schemas/purchase-order.schemas";
import { buildInventoryEntity } from "@/modules/inventory/tests/helpers/inventory.fixtures";
import { InMemoryInventoryRepository } from "@/modules/inventory/tests/helpers/in-memory-inventory.repository";
import { createMockNumberSequenceRepository } from "@/modules/settings/tests/helpers/mock-number-sequence.repository";
import { InMemoryStockMovementRepository } from "@/modules/stock-movement/tests/helpers/in-memory-stock-movement.repository";
import { ConflictError } from "@/shared/infrastructure/errors";
import type { PurchaseOrderId } from "@/shared/domain/ids";

import {
  PRODUCT_ID,
  PURCHASE_ORDER_ID,
  USER_ID,
  VALID_CREATE_INPUT,
  WAREHOUSE_ID,
  buildApprovedPurchaseOrderEntity,
} from "../tests/helpers/purchase-order.fixtures";
import { InMemoryPurchaseOrderRepository } from "../tests/helpers/in-memory-purchase-order.repository";
import { MockAuditLogger } from "../tests/helpers/mock-audit-logger";
import { createPassThroughTransactionRunner } from "../tests/helpers/transaction-test-runner";

const NEW_ID = "5b0f3a52-6a3d-4c1e-9a77-0d6c2f1b8e11";
const RECEIPT_ID = "6c1f3a52-6a3d-4c1e-9a77-0d6c2f1b8e22";
const OTHER_RECEIPT_ID = "7d2f3a52-6a3d-4c1e-9a77-0d6c2f1b8e33";

class LockRecordingRepository extends InMemoryPurchaseOrderRepository {
  readonly calls: string[] = [];

  override async lockForChange(): Promise<void> {
    this.calls.push("lock");
  }

  override findById(id: PurchaseOrderId) {
    this.calls.push("read");
    return super.findById(id);
  }
}

function setup() {
  const orders = new LockRecordingRepository();
  orders.seed([buildApprovedPurchaseOrderEntity()]);
  const inventory = new InMemoryInventoryRepository();
  inventory.seed([
    buildInventoryEntity({ productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID, quantityOnHand: 50 }),
  ]);
  const movements = new InMemoryStockMovementRepository();
  const runner = createPassThroughTransactionRunner({
    purchaseOrderRepository: orders,
    inventoryRepository: inventory,
    stockMovementRepository: movements,
    auditLogger: new MockAuditLogger(),
    userId: USER_ID,
  });
  const stock = async () =>
    (await inventory.findByProductAndWarehouse(PRODUCT_ID, WAREHOUSE_ID))?.quantityOnHand;
  const receive = (quantity: number, receiptId?: string) =>
    new ReceivePurchaseOrderService(runner).execute(
      { id: PURCHASE_ORDER_ID },
      { receiptId, items: [{ productId: PRODUCT_ID, quantity }] },
    );
  return { orders, movements, runner, stock, receive };
}

describe("ReceivePurchaseOrderService: repeating a receive", () => {
  it("adds the goods once when the same receipt is sent again", async () => {
    const { stock, movements, receive } = setup();
    await receive(4, RECEIPT_ID);
    const again = await receive(4, RECEIPT_ID);

    expect(again.items[0]?.receivedQuantity).toBe(4);
    expect(await stock()).toBe(54);
    expect(movements.count()).toBe(1);
  });

  it("answers a repeated full receive with the received order", async () => {
    const { stock, receive } = setup();
    await receive(100, RECEIPT_ID);
    expect((await receive(100, RECEIPT_ID)).status).toBe("RECEIVED");
    expect(await stock()).toBe(150);
  });

  it("refuses the same receipt with another quantity and adds nothing", async () => {
    const { stock, receive } = setup();
    await receive(4, RECEIPT_ID);
    const error = await receive(6, RECEIPT_ID).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictError);
    expect((error as ConflictError).details).toMatchObject({ savedId: PURCHASE_ORDER_ID });
    expect(await stock()).toBe(54);
  });

  it("still receives a second, separate delivery of the same size", async () => {
    const { stock, receive } = setup();
    await receive(4, RECEIPT_ID);
    await receive(4, OTHER_RECEIPT_ID);
    expect(await stock()).toBe(58);
  });

  it("works without a receipt id", async () => {
    const { stock, receive } = setup();
    await receive(4);
    expect(await stock()).toBe(54);
  });

  it("locks the order before reading it", async () => {
    const { orders, receive } = setup();
    await receive(4, RECEIPT_ID);
    expect(orders.calls.slice(0, 2)).toEqual(["lock", "read"]);
  });
});

describe("receiptMovementId", () => {
  it("is a UUID, the same for the same pair and different for another one", () => {
    const id = receiptMovementId(RECEIPT_ID, PRODUCT_ID);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(receiptMovementId(RECEIPT_ID, PRODUCT_ID)).toBe(id);
    expect(receiptMovementId(OTHER_RECEIPT_ID, PRODUCT_ID)).not.toBe(id);
    expect(receiptMovementId(RECEIPT_ID, NEW_ID)).not.toBe(id);
  });
});

describe("CreatePurchaseOrderService: repeating a save with the same id", () => {
  const input = { ...VALID_CREATE_INPUT, poNumber: "PO-REPEAT", id: NEW_ID } as unknown as CreatePurchaseOrderInput;

  it("returns the saved purchase instead of making a second one", async () => {
    const { orders, runner } = setup();
    const service = new CreatePurchaseOrderService(runner, createMockNumberSequenceRepository());
    const before = orders.count();
    const first = await service.execute(input);

    expect(first.id).toBe(NEW_ID);
    expect(await service.execute(input)).toEqual(first);
    expect(orders.count()).toBe(before + 1);
  });

  it("refuses, naming the saved purchase, when it changed since", async () => {
    const { runner } = setup();
    const service = new CreatePurchaseOrderService(runner, createMockNumberSequenceRepository());
    await service.execute(input);
    await expect(
      service.execute({ ...input, items: [{ ...input.items[0]!, quantity: 7 }] }),
    ).rejects.toMatchObject({ details: { savedId: NEW_ID } });
  });
});
