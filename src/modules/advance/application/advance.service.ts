import type { Prisma } from "@/generated/prisma/client";
import {
  postAdvanceKeptAsFeeJournal,
  postAdvanceReceivedJournal,
  postAdvanceRefundedJournal,
  voidOperationalJournals,
} from "@/modules/accounting/application/services/operational-journal-posting.service";
import { createAccountRepositoryFromUnitOfWork } from "@/modules/accounting/infrastructure/factories/create-account.repository";
import { createJournalEntryRepositoryFromUnitOfWork } from "@/modules/accounting/infrastructure/factories/create-journal-entry.repository";
import { createPaymentApplicationServices } from "@/modules/payment/infrastructure";
import { parseRequest } from "@/shared/application/validation";
import type { UserId } from "@/shared/domain/ids";
import type { SharedDeps } from "@/shared/infrastructure/di/shared-deps";
import { runWithRepositoryUnitOfWork } from "@/shared/infrastructure/database";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type {
  AdvanceDto,
  ApplyAdvancesResultDto,
  OrderAdvancesDto,
  SettleAdvancesResultDto,
} from "./advance.dto";
import {
  AdvanceIdSchema,
  CreateAdvanceSchema,
  type CreateAdvanceInput,
} from "./advance.schemas";

const ADVANCE_MODULE = "advance";
const ADVANCE_ENTITY = "Advance";

const money = (value: number) => Math.round(value * 100) / 100;

const ADVANCE_INCLUDE = {
  applications: { include: { payment: { select: { status: true } } } },
} satisfies Prisma.AdvanceInclude;

type AdvanceRow = Prisma.AdvanceGetPayload<{ include: typeof ADVANCE_INCLUDE }>;

function toDto(row: AdvanceRow): AdvanceDto {
  const amount = Number(row.amount);
  const appliedAmount = money(
    row.applications
      .filter((application) => application.payment.status !== "VOID")
      .reduce((sum, application) => sum + Number(application.amount), 0),
  );
  return {
    id: row.id,
    advanceNumber: row.advanceNumber,
    rentalOrderId: row.rentalOrderId,
    customerId: row.customerId,
    advanceDate: row.advanceDate.toISOString(),
    paymentMethod: row.paymentMethod,
    amount,
    appliedAmount,
    refundedAmount: Number(row.refundedAmount),
    keptAmount: Number(row.keptAmount),
    remainingAmount:
      row.status === "ACTIVE"
        ? money(amount - appliedAmount - Number(row.refundedAmount) - Number(row.keptAmount))
        : 0,
    referenceNumber: row.referenceNumber,
    notes: row.notes,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Holds these advances until the transaction ends, so using, cancelling and
 * refunding one happen one after another. Call it before reading them.
 */
async function lockAdvance(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "advances" WHERE id = ${id}::uuid FOR UPDATE`;
}

async function lockOrderAdvances(
  tx: Prisma.TransactionClient,
  rentalOrderId: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM "advances" WHERE "rentalOrderId" = ${rentalOrderId}::uuid ORDER BY id FOR UPDATE
  `;
}

/** Somebody else used, cancelled or refunded the advance in the meantime. */
class AdvanceNoLongerAvailableError extends Error {}

/**
 * Money a customer pays before the rental is billed.
 *
 *   take an advance    Dr Cash/Bank  Cr Customer Advances (not income yet)
 *   invoice is issued  the advance is used as a payment on that invoice:
 *                      Dr Customer Advances  Cr Accounts Receivable
 */
export class AdvanceService {
  constructor(
    private readonly deps: SharedDeps,
    private readonly userId: string | undefined,
  ) {}

  async listForOrder(rentalOrderId: string): Promise<OrderAdvancesDto> {
    parseRequest(AdvanceIdSchema, { id: rentalOrderId });

    return runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
      const rows = await tx.advance.findMany({
        where: { rentalOrderId },
        orderBy: { createdAt: "asc" },
        include: ADVANCE_INCLUDE,
      });
      const items = rows.map(toDto);
      const active = items.filter((item) => item.status === "ACTIVE");
      return {
        items,
        totalAmount: money(active.reduce((sum, item) => sum + item.amount, 0)),
        appliedAmount: money(active.reduce((sum, item) => sum + item.appliedAmount, 0)),
        remainingAmount: money(active.reduce((sum, item) => sum + item.remainingAmount, 0)),
      };
    });
  }

  async create(input: CreateAdvanceInput): Promise<AdvanceDto> {
    const data = parseRequest(CreateAdvanceSchema, input);

    const saved = await this.findEarlierSave(data);
    if (saved !== null) {
      return saved;
    }

    try {
      return await this.createNew(data);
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
   * The advance an earlier try of this save already stored, or null. If it was
   * cancelled since, or differs from what is sent now, it is refused rather
   * than answered as if the new details were saved.
   */
  private async findEarlierSave(data: CreateAdvanceInput): Promise<AdvanceDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }
    const userId = this.requireUser();

    return runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
      const row = await tx.advance.findUnique({ where: { id }, include: ADVANCE_INCLUDE });
      // Only the person who saved it is retrying; anyone else gets a plain conflict.
      if (row === null || row.createdById !== userId) {
        return null;
      }

      const unchanged =
        row.status === "ACTIVE" &&
        row.rentalOrderId === data.rentalOrderId &&
        row.paymentMethod === data.paymentMethod &&
        Number(row.amount).toFixed(2) === data.amount.toFixed(2) &&
        row.advanceDate.toISOString().slice(0, 10) === data.advanceDate.toISOString().slice(0, 10) &&
        (row.referenceNumber ?? "") === (data.referenceNumber ?? "") &&
        (row.notes ?? "") === (data.notes ?? "");
      if (!unchanged) {
        throw new ConflictError({
          message: `This advance was already saved as ${row.advanceNumber}. Your latest changes are not in it.`,
          details: { savedId: row.id, advanceNumber: row.advanceNumber },
        });
      }

      return toDto(row);
    });
  }

  private async createNew(data: CreateAdvanceInput): Promise<AdvanceDto> {
    const userId = this.requireUser();

    return runWithRepositoryUnitOfWork(this.deps, async (context) => {
      const { tx } = context;
      const order = await tx.rentalOrder.findUnique({
        where: { id: data.rentalOrderId },
        select: { id: true, customerId: true, status: true },
      });
      if (order === null) {
        throw new NotFoundError({ message: "Order not found" });
      }
      if (order.status === "CANCELLED") {
        throw new UnprocessableError({
          message: "This order is cancelled, so it cannot take an advance.",
        });
      }

      const advanceNumber = await this.nextAdvanceNumber(tx);
      const created = await tx.advance.create({
        data: {
          ...(data.id !== undefined ? { id: data.id } : {}),
          advanceNumber,
          rentalOrderId: order.id,
          customerId: order.customerId,
          advanceDate: data.advanceDate,
          paymentMethod: data.paymentMethod,
          amount: data.amount,
          referenceNumber: data.referenceNumber ?? null,
          notes: data.notes ?? null,
          createdById: userId,
        },
        include: ADVANCE_INCLUDE,
      });

      await postAdvanceReceivedJournal(
        {
          accountRepository: createAccountRepositoryFromUnitOfWork(context),
          journalEntryRepository: createJournalEntryRepositoryFromUnitOfWork(context),
          userId: userId as UserId,
        },
        {
          advanceId: created.id,
          advanceNumber,
          advanceDate: data.advanceDate,
          amount: data.amount,
          paymentMethod: data.paymentMethod,
        },
      );

      await context.deps.auditLogger.log({
        module: ADVANCE_MODULE,
        entityName: ADVANCE_ENTITY,
        recordId: created.id,
        action: "CREATE",
        status: "SUCCESS",
        newValues: {
          advanceNumber,
          rentalOrderId: order.id,
          amount: data.amount,
          paymentMethod: data.paymentMethod,
        },
      });

      return toDto(created);
    });
  }

  /** Cancels an advance taken by mistake. Only while none of it has been used. */
  async void(params: { id: string }): Promise<AdvanceDto> {
    const { id } = parseRequest(AdvanceIdSchema, params);
    this.requireUser();

    return runWithRepositoryUnitOfWork(this.deps, async (context) => {
      const { tx } = context;
      await lockAdvance(tx, id);
      const existing = await tx.advance.findUnique({
        where: { id },
        include: ADVANCE_INCLUDE,
      });
      if (existing === null) {
        throw new NotFoundError({ message: "Advance not found" });
      }
      if (existing.status === "VOID") {
        throw new UnprocessableError({ message: "This advance is already cancelled." });
      }
      const current = toDto(existing);
      if (current.appliedAmount > 0) {
        throw new UnprocessableError({
          message:
            "Part of this advance is already used on an invoice, so it cannot be cancelled.",
        });
      }
      if (current.refundedAmount > 0 || current.keptAmount > 0) {
        throw new UnprocessableError({
          message: "This advance was already refunded or kept when the order was cancelled.",
        });
      }

      await voidOperationalJournals(
        createJournalEntryRepositoryFromUnitOfWork(context),
        "OTHER",
        existing.id,
      );
      const updated = await tx.advance.update({
        where: { id },
        data: { status: "VOID" },
        include: ADVANCE_INCLUDE,
      });

      await context.deps.auditLogger.log({
        module: ADVANCE_MODULE,
        entityName: ADVANCE_ENTITY,
        recordId: id,
        action: "CANCEL",
        status: "SUCCESS",
        oldValues: { status: existing.status },
        newValues: { status: "VOID" },
      });

      return toDto(updated);
    });
  }

  /** How much advance money this order still holds (what a cancellation must settle). */
  async heldForOrder(rentalOrderId: string): Promise<number> {
    return (await this.listForOrder(rentalOrderId)).remainingAmount;
  }

  /**
   * When an order is cancelled: pays back the advance it still holds, except
   * `keepAmount`, which the business keeps as a cancellation fee (income).
   * The fee is taken from the oldest advances first.
   */
  async settleOnCancel(params: {
    rentalOrderId: string;
    keepAmount: number;
  }): Promise<SettleAdvancesResultDto> {
    const { id: rentalOrderId } = parseRequest(AdvanceIdSchema, { id: params.rentalOrderId });
    const userId = this.requireUser();
    const keepAmount = money(params.keepAmount);
    if (!Number.isFinite(keepAmount) || keepAmount < 0) {
      throw new UnprocessableError({ message: "The fee cannot be less than zero." });
    }

    return runWithRepositoryUnitOfWork(this.deps, async (context) => {
      const { tx } = context;
      await lockOrderAdvances(tx, rentalOrderId);
      const rows = await tx.advance.findMany({
        where: { rentalOrderId, status: "ACTIVE" },
        orderBy: { createdAt: "asc" },
        include: ADVANCE_INCLUDE,
      });
      const held = money(rows.reduce((sum, row) => sum + toDto(row).remainingAmount, 0));
      if (held <= 0) {
        return { refundedAmount: 0, keptAmount: 0 };
      }
      if (keepAmount > held) {
        throw new UnprocessableError({
          message: `The fee cannot be more than the advance held (${held.toFixed(2)}).`,
        });
      }

      const deps = {
        accountRepository: createAccountRepositoryFromUnitOfWork(context),
        journalEntryRepository: createJournalEntryRepositoryFromUnitOfWork(context),
        userId: userId as UserId,
      };
      const today = new Date();
      let feeLeft = keepAmount;
      let refunded = 0;
      let kept = 0;

      for (const row of rows) {
        const remaining = toDto(row).remainingAmount;
        if (remaining <= 0) {
          continue;
        }
        const keep = money(Math.min(remaining, feeLeft));
        const refund = money(remaining - keep);
        feeLeft = money(feeLeft - keep);

        if (refund > 0) {
          await postAdvanceRefundedJournal(deps, {
            advanceId: row.id,
            advanceNumber: row.advanceNumber,
            refundDate: today,
            amount: refund,
            paymentMethod: row.paymentMethod,
          });
        }
        if (keep > 0) {
          await postAdvanceKeptAsFeeJournal(deps, {
            advanceId: row.id,
            advanceNumber: row.advanceNumber,
            date: today,
            amount: keep,
          });
        }

        await tx.advance.update({
          where: { id: row.id },
          data: {
            refundedAmount: money(Number(row.refundedAmount) + refund),
            keptAmount: money(Number(row.keptAmount) + keep),
            settledAt: today,
          },
        });
        await context.deps.auditLogger.log({
          module: ADVANCE_MODULE,
          entityName: ADVANCE_ENTITY,
          recordId: row.id,
          action: "UPDATE",
          status: "SUCCESS",
          newValues: { refunded: refund, keptAsFee: keep, reason: "order cancelled" },
        });
        refunded = money(refunded + refund);
        kept = money(kept + keep);
      }

      return { refundedAmount: refunded, keptAmount: kept };
    });
  }

  /**
   * Uses the order's advances to pay this invoice, oldest first, up to the
   * invoice balance. Each use is a normal payment on the invoice (so the
   * balance, status and books all update the usual way) linked to its advance.
   * Safe to call again, also at the same moment: an advance is checked again
   * under a lock just before it is used, so it is never used twice.
   */
  async applyToInvoice(invoiceId: string): Promise<ApplyAdvancesResultDto> {
    const { id } = parseRequest(AdvanceIdSchema, { id: invoiceId });
    this.requireUser();

    const plan = await runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
      const invoice = await tx.rentalInvoice.findUnique({
        where: { id },
        select: {
          id: true,
          customerId: true,
          rentalOrderId: true,
          status: true,
          balance: true,
        },
      });
      if (invoice === null) {
        throw new NotFoundError({ message: "Invoice not found" });
      }
      const uses: Array<{ advance: AdvanceDto; amount: number }> = [];
      if (invoice.status !== "ISSUED" && invoice.status !== "PARTIALLY_PAID") {
        return { invoice, uses };
      }

      const rows = await tx.advance.findMany({
        where: { rentalOrderId: invoice.rentalOrderId, status: "ACTIVE" },
        orderBy: { createdAt: "asc" },
        include: ADVANCE_INCLUDE,
      });

      let owed = money(Number(invoice.balance));
      for (const row of rows) {
        const advance = toDto(row);
        const amount = money(Math.min(advance.remainingAmount, owed));
        if (amount > 0) {
          uses.push({ advance, amount });
          owed = money(owed - amount);
        }
      }
      return { invoice, uses };
    });

    const paymentServices = createPaymentApplicationServices(this.deps, this.userId);
    const paymentIds: string[] = [];
    let appliedAmount = 0;

    for (const { advance, amount } of plan.uses) {
      const payment = await paymentServices.createPayment.execute({
        rentalInvoiceId: plan.invoice.id,
        customerId: plan.invoice.customerId,
        paymentDate: new Date(),
        paymentMethod: advance.paymentMethod as CreateAdvanceInput["paymentMethod"],
        amount,
        referenceNumber: advance.advanceNumber,
        notes: `Advance ${advance.advanceNumber} used`,
      });

      try {
        await runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
          await lockAdvance(tx, advance.id);
          const row = await tx.advance.findUnique({
            where: { id: advance.id },
            include: ADVANCE_INCLUDE,
          });
          if (row === null || toDto(row).remainingAmount < amount) {
            throw new AdvanceNoLongerAvailableError();
          }
          await tx.advanceApplication.create({
            data: { advanceId: advance.id, paymentId: payment.id, amount },
          });
        });
        await paymentServices.postPayment.execute({ id: payment.id });
      } catch (error) {
        await this.undoUnpostedApplication(paymentServices, payment.id);
        if (error instanceof AdvanceNoLongerAvailableError) {
          continue;
        }
        throw error;
      }

      paymentIds.push(payment.id);
      appliedAmount = money(appliedAmount + amount);
    }

    return { appliedAmount, paymentIds };
  }

  private async undoUnpostedApplication(
    paymentServices: ReturnType<typeof createPaymentApplicationServices>,
    paymentId: string,
  ): Promise<void> {
    try {
      await runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
        await tx.advanceApplication.deleteMany({ where: { paymentId } });
      });
      await paymentServices.voidPayment.execute({ id: paymentId });
    } catch {
      // Best effort: the original error is the one worth reporting.
    }
  }

  private requireUser(): string {
    if (this.userId === undefined) {
      throw new UnauthorizedError({ message: "User context is required" });
    }
    return this.userId;
  }

  private async nextAdvanceNumber(tx: Prisma.TransactionClient): Promise<string> {
    const latest = await tx.advance.findMany({
      select: { advanceNumber: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const highest = latest.reduce((max, row) => {
      const match = /^ADV-(\d+)$/.exec(row.advanceNumber);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    return `ADV-${String(highest + 1).padStart(5, "0")}`;
  }
}
