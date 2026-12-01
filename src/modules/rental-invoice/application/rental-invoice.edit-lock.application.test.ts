import { describe, expect, it } from "vitest";

import { InMemoryRentalInvoiceRepository } from "@/modules/rental-invoice/tests/helpers/in-memory-rental-invoice.repository";
import { IssueRentalInvoiceService } from "@/modules/rental-invoice/application/services/issue-rental-invoice.service";
import { UpdateRentalInvoiceService } from "@/modules/rental-invoice/application/services/update-rental-invoice.service";
import type { IRentalInvoiceTransactionRunner } from "@/modules/rental-invoice/application/services/rental-invoice-transaction.runner";
import type { RentalInvoiceId } from "@/shared/domain/ids";

const ID = "5b0f3a52-6a3d-4c1e-9a77-0d6c2f1b8e11";

class RecordingRepository extends InMemoryRentalInvoiceRepository {
  readonly calls: string[] = [];

  override async lockForChange(): Promise<void> {
    this.calls.push("lock");
  }

  override findById(id: RentalInvoiceId) {
    this.calls.push("read");
    return super.findById(id);
  }
}

function setup() {
  const rentalInvoiceRepository = new RecordingRepository();
  const runner = {
    run: (operation: (scope: unknown) => unknown) => operation({ rentalInvoiceRepository }),
  } as unknown as IRentalInvoiceTransactionRunner;
  return { rentalInvoiceRepository, runner };
}

describe("editing and issuing one invoice at the same moment", () => {
  it("edits only after locking the invoice", async () => {
    const { rentalInvoiceRepository, runner } = setup();
    await new UpdateRentalInvoiceService(runner).execute({ id: ID }, { notes: "x" }).catch(() => null);
    expect(rentalInvoiceRepository.calls).toEqual(["lock", "read"]);
  });

  it("issues only after locking the invoice", async () => {
    const { rentalInvoiceRepository, runner } = setup();
    await new IssueRentalInvoiceService(runner).execute({ id: ID }).catch(() => null);
    expect(rentalInvoiceRepository.calls).toEqual(["lock", "read"]);
  });
});
