import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import {
  SupplierPayment,
  SupplierPaymentInvariantError,
} from "@/modules/supplier-payment/domain";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { CreateSupplierPaymentData } from "@/modules/supplier-payment/domain/supplier-payment.types";

import type { SupplierPaymentDto } from "../dtos/supplier-payment.dto";
import {
  toCreateSupplierPaymentData,
  toPurchaseOrderId,
  toSupplierPaymentDto,
  toSupplierPaymentId,
  toUserId,
} from "../mappers/supplier-payment.mapper";
import {
  CreateSupplierPaymentSchema,
  type CreateSupplierPaymentInput,
} from "../schemas/supplier-payment.schemas";
import { toSupplierPaymentAuditValues } from "./supplier-payment-audit.mapper";
import { validatePurchaseOrderForSupplierPayment } from "./supplier-payment-purchase-order.validation";
import {
  SUPPLIER_PAYMENT_ENTITY_NAME,
  SUPPLIER_PAYMENT_MODULE,
} from "./supplier-payment-service.constants";
import type { ISupplierPaymentTransactionRunner } from "./supplier-payment-transaction.runner";

/** Everything the form can set, in one comparable form. */
function paymentContent(
  payment: Omit<CreateSupplierPaymentData, "id" | "paymentNumber" | "createdById">,
) {
  return JSON.stringify([
    payment.purchaseOrderId,
    payment.supplierId,
    payment.paymentDate.toISOString().slice(0, 10),
    payment.paymentMethod,
    payment.amount.toFixed(2),
    payment.referenceNumber ?? "",
    payment.notes ?? "",
  ]);
}

export class CreateSupplierPaymentService {
  constructor(
    private readonly transactionRunner: ISupplierPaymentTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(
    input: CreateSupplierPaymentInput,
  ): Promise<SupplierPaymentDto> {
    const data = parseRequest(CreateSupplierPaymentSchema, input);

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
  private async findEarlierSave(
    data: CreateSupplierPaymentInput,
  ): Promise<SupplierPaymentDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ supplierPaymentRepository, userId }) => {
      const payment = await supplierPaymentRepository.findById(toSupplierPaymentId(id));
      // Only the person who saved it is retrying; anyone else gets a plain conflict.
      if (payment === null || userId === undefined || payment.createdById !== userId) {
        return null;
      }

      const sent = SupplierPayment.create(
        toCreateSupplierPaymentData(
          { ...data, paymentNumber: payment.paymentNumber },
          toUserId(userId),
        ),
      );
      if (payment.status === "VOID" || paymentContent(payment) !== paymentContent(sent)) {
        throw new ConflictError({
          message: `This payment was already saved as ${payment.paymentNumber}. Your latest changes are not in it.`,
          details: { savedId: payment.id, paymentNumber: payment.paymentNumber },
        });
      }

      return toSupplierPaymentDto(payment);
    });
  }

  private async create(data: CreateSupplierPaymentInput): Promise<SupplierPaymentDto> {
    const paymentNumber = await resolveDocumentCode(
      this.numberSequences,
      "SUPPLIER_PAYMENT",
      data.paymentNumber,
    );

    return this.transactionRunner.run(
      async ({
        supplierPaymentRepository,
        purchaseOrderRepository,
        auditLogger,
        userId,
      }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create supplier payment",
          });
        }

        const createData = toCreateSupplierPaymentData(
          { ...data, paymentNumber },
          toUserId(userId),
        );

        try {
          SupplierPayment.create(createData);
        } catch (error) {
          if (error instanceof SupplierPaymentInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          throw error;
        }

        const purchaseOrderId = toPurchaseOrderId(data.purchaseOrderId);
        const purchaseOrder = await purchaseOrderRepository.findById(
          purchaseOrderId,
        );

        if (purchaseOrder === null) {
          throw new NotFoundError({
            message: "Purchase order not found",
            details: { purchaseOrderId: data.purchaseOrderId },
          });
        }

        await purchaseOrderRepository.lockForSupplierPaymentCommitment(
          purchaseOrderId,
        );

        const authoritativePurchaseOrder =
          await purchaseOrderRepository.findById(purchaseOrderId);

        if (authoritativePurchaseOrder === null) {
          throw new NotFoundError({
            message: "Purchase order not found",
            details: { purchaseOrderId: data.purchaseOrderId },
          });
        }

        validatePurchaseOrderForSupplierPayment(
          authoritativePurchaseOrder,
          data.supplierId,
          data.amount,
          {
            pendingAmount:
              await supplierPaymentRepository.sumPendingAmountByPurchaseOrderId(
                purchaseOrderId,
              ),
          },
        );

        const existing = await supplierPaymentRepository.findByPaymentNumber(
          createData.paymentNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Supplier payment number already exists",
            details: { paymentNumber: createData.paymentNumber },
          });
        }

        const payment = await supplierPaymentRepository.create(createData);

        await auditLogger.log({
          module: SUPPLIER_PAYMENT_MODULE,
          entityName: SUPPLIER_PAYMENT_ENTITY_NAME,
          recordId: payment.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toSupplierPaymentAuditValues(payment),
        });

        return toSupplierPaymentDto(payment);
      },
    );
  }
}
