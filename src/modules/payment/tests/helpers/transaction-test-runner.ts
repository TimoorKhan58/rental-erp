import { InMemoryAccountRepository } from "@/modules/accounting/tests/helpers/in-memory-account.repository";
import { InMemoryJournalEntryRepository } from "@/modules/accounting/tests/helpers/in-memory-journal-entry.repository";
import type { InMemoryRentalInvoiceRepository } from "@/modules/rental-invoice/tests/helpers/in-memory-rental-invoice.repository";
import type {
  IPaymentTransactionRunner,
  PaymentWriteScope,
} from "@/modules/payment/application/services/payment-transaction.runner";
import { runWithPaymentCommitmentLockScope } from "@/modules/payment/infrastructure/payment-commitment-lock";
import { mockNotificationWriteScopeDeps } from "@/shared/infrastructure/notifications/test-helpers/mock-notification-deps";

import type { InMemoryPaymentRepository } from "./in-memory-payment.repository";
import type { MockAuditLogger } from "./mock-audit-logger";

export function createPassThroughTransactionRunner(
  scope: PaymentWriteScope,
): IPaymentTransactionRunner {
  return {
    run: (operation) =>
      runWithPaymentCommitmentLockScope(() => operation(scope)),
  };
}

export function createRollbackTransactionRunner(
  paymentRepository: InMemoryPaymentRepository,
  rentalInvoiceRepository: InMemoryRentalInvoiceRepository,
  auditLogger: MockAuditLogger,
  userId: string | undefined,
): IPaymentTransactionRunner {
  const accountRepository = new InMemoryAccountRepository();
  const journalEntryRepository = new InMemoryJournalEntryRepository();

  return {
    run: async (operation) => {
      const paymentSnapshot = paymentRepository.snapshot();
      const invoiceSnapshot = rentalInvoiceRepository.snapshot();
      const auditSnapshot = auditLogger.snapshot();

      try {
        return await runWithPaymentCommitmentLockScope(() =>
          operation({
            paymentRepository,
            rentalInvoiceRepository,
            accountRepository,
            journalEntryRepository,
            auditLogger,
            ...mockNotificationWriteScopeDeps,
            userId,
          }),
        );
      } catch (error) {
        paymentRepository.restore(paymentSnapshot);
        rentalInvoiceRepository.restore(invoiceSnapshot);
        auditLogger.restore(auditSnapshot);
        throw error;
      }
    },
  };
}
