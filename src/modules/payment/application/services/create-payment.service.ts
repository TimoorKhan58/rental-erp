import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import {
  Payment,
  PaymentInvariantError,
} from "@/modules/payment/domain";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { CreatePaymentData } from "@/modules/payment/domain/payment.types";

import type { PaymentDto } from "../dtos/payment.dto";
import {
  toCreatePaymentData,
  toPaymentDto,
  toPaymentId,
  toRentalInvoiceId,
  toUserId,
} from "../mappers/payment.mapper";
import {
  CreatePaymentSchema,
  type CreatePaymentInput,
} from "../schemas/payment.schemas";
import { toPaymentAuditValues } from "./payment-audit.mapper";
import { validateInvoiceForPayment } from "./payment-invoice.validation";
import {
  PAYMENT_ENTITY_NAME,
  PAYMENT_MODULE,
} from "./payment-service.constants";
import type { IPaymentTransactionRunner } from "./payment-transaction.runner";

/** Everything the form can set, in one comparable form. */
function paymentContent(payment: Omit<CreatePaymentData, "id" | "paymentNumber" | "createdById">) {
  return JSON.stringify([
    payment.rentalInvoiceId,
    payment.customerId,
    payment.paymentDate.toISOString().slice(0, 10),
    payment.paymentMethod,
    payment.amount.toFixed(2),
    payment.referenceNumber ?? "",
    payment.notes ?? "",
  ]);
}

export class CreatePaymentService {
  constructor(
    private readonly transactionRunner: IPaymentTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(input: CreatePaymentInput): Promise<PaymentDto> {
    const data = parseRequest(CreatePaymentSchema, input);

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
   * The payment an earlier try of this save already stored, or null. If it was
   * voided since, or differs from what is sent now, it is refused rather than
   * answered as if the new details were saved.
   */
  private async findEarlierSave(data: CreatePaymentInput): Promise<PaymentDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ paymentRepository, userId }) => {
      const payment = await paymentRepository.findById(toPaymentId(id));
      // Only the person who saved it is retrying; anyone else gets a plain conflict.
      if (payment === null || userId === undefined || payment.createdById !== userId) {
        return null;
      }

      const sent = Payment.create(
        toCreatePaymentData({ ...data, paymentNumber: payment.paymentNumber }, toUserId(userId)),
      );
      if (payment.status === "VOID" || paymentContent(payment) !== paymentContent(sent)) {
        throw new ConflictError({
          message: `This payment was already saved as ${payment.paymentNumber}. Your latest changes are not in it.`,
          details: { savedId: payment.id, paymentNumber: payment.paymentNumber },
        });
      }

      return toPaymentDto(payment);
    });
  }

  private async create(data: CreatePaymentInput): Promise<PaymentDto> {
    const paymentNumber = await resolveDocumentCode(
      this.numberSequences,
      "PAYMENT",
      data.paymentNumber,
    );

    return this.transactionRunner.run(
      async ({ paymentRepository, rentalInvoiceRepository, auditLogger, userId }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create payment",
          });
        }

        const createData = toCreatePaymentData(
          { ...data, paymentNumber },
          toUserId(userId),
        );

        try {
          Payment.create(createData);
        } catch (error) {
          if (error instanceof PaymentInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          throw error;
        }

        const invoiceId = toRentalInvoiceId(data.rentalInvoiceId);
        const invoice = await rentalInvoiceRepository.findById(invoiceId);

        if (invoice === null) {
          throw new NotFoundError({
            message: "Rental invoice not found",
            details: { rentalInvoiceId: data.rentalInvoiceId },
          });
        }

        await rentalInvoiceRepository.lockForPaymentCommitment(invoiceId);

        const authoritativeInvoice =
          await rentalInvoiceRepository.findById(invoiceId);

        if (authoritativeInvoice === null) {
          throw new NotFoundError({
            message: "Rental invoice not found",
            details: { rentalInvoiceId: data.rentalInvoiceId },
          });
        }

        validateInvoiceForPayment(
          authoritativeInvoice,
          data.customerId,
          data.amount,
          {
            pendingAmount:
              await paymentRepository.sumPendingAmountByRentalInvoiceId(
                invoiceId,
              ),
          },
        );

        const existing = await paymentRepository.findByPaymentNumber(
          createData.paymentNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Payment number already exists",
            details: { paymentNumber: createData.paymentNumber },
          });
        }

        const payment = await paymentRepository.create(createData);

        await auditLogger.log({
          module: PAYMENT_MODULE,
          entityName: PAYMENT_ENTITY_NAME,
          recordId: payment.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toPaymentAuditValues(payment),
        });

        return toPaymentDto(payment);
      },
    );
  }
}
