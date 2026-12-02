import type { RentalInvoiceId, RentalOrderId } from "@/shared/domain/ids";
import type { PaginatedResult } from "@/shared/domain/pagination";

import type { RentalInvoice } from "./rental-invoice.entity";
import type { RentalInvoiceListQuery } from "./rental-invoice-list.query";
import type { RentalInvoiceSummaryQuery } from "./rental-invoice-summary.query";
import type { RentalInvoiceSummaryResult } from "./rental-invoice-summary.types";
import type {
  CreateRentalInvoiceData,
  UpdateRentalInvoiceData,
  UpdateRentalInvoiceStatusData,
} from "./rental-invoice.types";

export interface IRentalInvoiceRepository {
  findById(id: RentalInvoiceId): Promise<RentalInvoice | null>;
  findByInvoiceNumber(invoiceNumber: string): Promise<RentalInvoice | null>;
  /** First non-VOID invoice for the order, if any. */
  findActiveByRentalOrderId(
    rentalOrderId: RentalOrderId,
  ): Promise<RentalInvoice | null>;
  findPaged(
    query: RentalInvoiceListQuery,
  ): Promise<PaginatedResult<RentalInvoice>>;
  findSummaryStats(
    query: RentalInvoiceSummaryQuery,
  ): Promise<RentalInvoiceSummaryResult>;
  /**
   * Returns the highest numeric sequence already committed for the given
   * invoice-number prefix (e.g. `INV-2026-`), or 0 when none exist.
   */
  findMaxSequenceForInvoicePrefix(prefix: string): Promise<number>;
  create(data: CreateRentalInvoiceData): Promise<RentalInvoice>;
  update(
    id: RentalInvoiceId,
    data: UpdateRentalInvoiceData,
  ): Promise<RentalInvoice>;
  updateStatus(
    id: RentalInvoiceId,
    data: UpdateRentalInvoiceStatusData,
  ): Promise<RentalInvoice>;
  claimStatusTransition(
    id: RentalInvoiceId,
    expected: RentalInvoice["status"] | ReadonlyArray<RentalInvoice["status"]>,
    data: UpdateRentalInvoiceStatusData,
  ): Promise<RentalInvoice | null>;
  /**
   * Atomically applies a signed payment delta to invoice money fields.
   * Positive delta records payment; negative delta reverses payment (void).
   * Returns null when predicates fail (concurrency or invariant violation).
   */
  applyPaymentDelta(
    id: RentalInvoiceId,
    delta: number,
  ): Promise<RentalInvoice | null>;
  /**
   * Serializes pending-payment create/update commands for one invoice.
   * Production: row-level lock; tests: in-memory mutex keyed by invoice id.
   */
  lockForPaymentCommitment(id: RentalInvoiceId): Promise<void>;
  /**
   * Holds the invoice until the transaction ends, so editing and issuing it
   * happen one after another and the books match the bill. Call it before
   * reading the invoice. Does nothing when the invoice does not exist.
   */
  lockForChange(id: RentalInvoiceId): Promise<void>;
}
