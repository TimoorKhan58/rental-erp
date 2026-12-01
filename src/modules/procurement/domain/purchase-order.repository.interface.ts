import type { PurchaseOrderId } from "@/shared/domain/ids";
import type { PaginatedResult } from "@/shared/domain/pagination";

import type { PurchaseOrder } from "./purchase-order.entity";
import type { PurchaseOrderListQuery } from "./purchase-order-list.query";
import type {
  CreatePurchaseOrderData,
  UpdatePurchaseOrderData,
  UpdatePurchaseOrderReceiveData,
} from "./purchase-order.types";

export interface IPurchaseOrderRepository {
  findById(id: PurchaseOrderId): Promise<PurchaseOrder | null>;
  findByPoNumber(poNumber: string): Promise<PurchaseOrder | null>;
  findPaged(
    query: PurchaseOrderListQuery,
  ): Promise<PaginatedResult<PurchaseOrder>>;
  create(data: CreatePurchaseOrderData): Promise<PurchaseOrder>;
  update(
    id: PurchaseOrderId,
    data: UpdatePurchaseOrderData,
  ): Promise<PurchaseOrder>;
  updateReceive(
    id: PurchaseOrderId,
    data: UpdatePurchaseOrderReceiveData,
  ): Promise<PurchaseOrder>;
  updateStatus(
    id: PurchaseOrderId,
    status: PurchaseOrder["status"],
  ): Promise<PurchaseOrder>;
  updatePaidAmount(
    id: PurchaseOrderId,
    paidAmount: number,
  ): Promise<PurchaseOrder>;
  /**
   * Phase 44 (N-44-04): atomically applies a signed payment delta to
   * paidAmount with SQL/domain predicates (non-negative, not above order total).
   */
  applyPaymentDelta(
    id: PurchaseOrderId,
    delta: number,
  ): Promise<PurchaseOrder | null>;
  /**
   * Phase 46 (N-44-06): serializes pending supplier-payment commitment for one
   * purchase order. Must remain held through read → validate → create in the
   * same UoW.
   */
  lockForSupplierPaymentCommitment(id: PurchaseOrderId): Promise<void>;
  /**
   * Holds the purchase order until the transaction ends, so receiving,
   * approving, cancelling and editing it happen one after another. Call it
   * before reading the order. Does nothing when the order does not exist.
   */
  lockForChange(id: PurchaseOrderId): Promise<void>;
}
