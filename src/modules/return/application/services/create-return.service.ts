import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import { Return } from "@/modules/return/domain";
import { ReturnInvariantError } from "@/modules/return/domain";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { ReturnDto } from "../dtos/return.dto";
import {
  toCreateReturnData,
  toDispatchId,
  toReturnDto,
  toReturnId,
  toRentalOrderId,
  toUserId,
} from "../mappers/return.mapper";
import {
  CreateReturnSchema,
  type CreateReturnInput,
} from "../schemas/return.schemas";
import { toReturnAuditValues } from "./return-audit.mapper";
import {
  loadPriorReturnsForDispatch,
  validateDispatchForReturn,
  validateReturnItemsForDispatch,
} from "./return-dispatch.validation";
import {
  RETURN_ENTITY_NAME,
  RETURN_MODULE,
} from "./return-service.constants";
import type { IReturnTransactionRunner } from "./return-transaction.runner";

const text = (value: string | null | undefined) => value?.trim() ?? "";
const day = (value: Date | null | undefined) => value?.toISOString().slice(0, 10) ?? "";

/** A split the form left out was worked out on saving, so only a sent one is compared. */
const sameSplit = (sent: number | null | undefined, saved: number | null) =>
  sent === null || sent === undefined || sent === saved;

/** Whether the saved return is what the form sends now. */
function sameContent(saved: Return, sent: CreateReturnInput): boolean {
  return (
    (sent.returnNumber === undefined || text(sent.returnNumber) === saved.returnNumber) &&
    sent.rentalOrderId === saved.rentalOrderId &&
    sent.dispatchId === saved.dispatchId &&
    day(sent.returnDate) === day(saved.returnDate) &&
    text(sent.remarks) === text(saved.remarks) &&
    sent.items.length === saved.items.length &&
    sent.items.every((item) =>
      saved.items.some(
        (line) =>
          item.rentalOrderItemId === line.rentalOrderItemId &&
          item.quantity === line.returnedQuantity &&
          sameSplit(item.ownedQuantity, line.ownedQuantity) &&
          sameSplit(item.externalQuantity, line.externalQuantity) &&
          text(item.notes) === text(line.notes),
      ),
    )
  );
}

export class CreateReturnService {
  constructor(
    private readonly transactionRunner: IReturnTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(input: CreateReturnInput): Promise<ReturnDto> {
    const data = parseRequest(CreateReturnSchema, input);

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
   * The return an earlier try of this save already stored, or null. If it
   * differs from what is sent now, it is refused rather than answered as if
   * the new details were saved.
   */
  private async findEarlierSave(data: CreateReturnInput): Promise<ReturnDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ returnRepository, userId }) => {
      const saved = await returnRepository.findById(toReturnId(id));
      if (saved === null || userId === undefined || saved.createdById !== userId) {
        return null;
      }

      if (saved.status === "CANCELLED" || !sameContent(saved, data)) {
        throw new ConflictError({
          message: `This return was already saved as ${saved.returnNumber}. Your latest changes are not in it.`,
          details: { savedId: saved.id, returnNumber: saved.returnNumber },
        });
      }

      return toReturnDto(saved);
    });
  }

  private async create(data: CreateReturnInput): Promise<ReturnDto> {
    const returnNumber = await resolveDocumentCode(
      this.numberSequences,
      "RETURN",
      data.returnNumber,
    );

    return this.transactionRunner.run(
      async ({
        returnRepository,
        dispatchRepository,
        rentalOrderRepository,
        auditLogger,
        userId,
      }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create return",
          });
        }

        const createData = toCreateReturnData(
          { ...data, returnNumber },
          toUserId(userId),
        );

        try {
          Return.create(createData);
        } catch (error) {
          if (error instanceof ReturnInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          throw error;
        }

        const dispatch = await dispatchRepository.findById(
          toDispatchId(data.dispatchId),
        );

        if (dispatch === null) {
          throw new NotFoundError({
            message: "Dispatch not found",
            details: { dispatchId: data.dispatchId },
          });
        }

        validateDispatchForReturn(dispatch);

        if (dispatch.rentalOrderId !== toRentalOrderId(data.rentalOrderId)) {
          throw new UnprocessableError({
            message: "Dispatch does not belong to rental order",
          });
        }

        const rentalOrder = await rentalOrderRepository.findById(
          toRentalOrderId(data.rentalOrderId),
        );

        if (rentalOrder === null) {
          throw new NotFoundError({
            message: "Rental order not found",
            details: { rentalOrderId: data.rentalOrderId },
          });
        }

        await dispatchRepository.lockForReturnCapacity(dispatch.id);

        const priorReturns = await loadPriorReturnsForDispatch(
          returnRepository,
          dispatch.id,
        );

        const resolvedItems = validateReturnItemsForDispatch(
          createData.items,
          dispatch,
          priorReturns,
        );

        const existing = await returnRepository.findByReturnNumber(
          createData.returnNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Return number already exists",
            details: { returnNumber: createData.returnNumber },
          });
        }

        const returnRecord = await returnRepository.create({
          ...createData,
          items: resolvedItems,
        });

        await auditLogger.log({
          module: RETURN_MODULE,
          entityName: RETURN_ENTITY_NAME,
          recordId: returnRecord.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toReturnAuditValues(returnRecord),
        });

        return toReturnDto(returnRecord);
      },
    );
  }
}
