import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import { Dispatch } from "@/modules/dispatch/domain";
import {
  DispatchInvariantError,
} from "@/modules/dispatch/domain";
import type { ExternalRentalAgreement } from "@/modules/external-rental/domain";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { DispatchDto } from "../dtos/dispatch.dto";
import {
  toCreateDispatchData,
  toDispatchDto,
  toDispatchId,
  toRentalOrderId,
  toUserId,
} from "../mappers/dispatch.mapper";
import {
  CreateDispatchSchema,
  type CreateDispatchInput,
} from "../schemas/dispatch.schemas";
import { toDispatchAuditValues } from "./dispatch-audit.mapper";
import { validateRentalOrderForDispatch } from "./dispatch-rental-order.validation";
import {
  DISPATCH_ENTITY_NAME,
  DISPATCH_MODULE,
} from "./dispatch-service.constants";
import type { IDispatchTransactionRunner } from "./dispatch-transaction.runner";

const text = (value: string | null | undefined) => value?.trim() ?? "";
const day = (value: Date | null | undefined) => value?.toISOString().slice(0, 10) ?? "";

/** A split the form left out was worked out on saving, so only a sent one is compared. */
const sameSplit = (sent: number | null | undefined, saved: number | null) =>
  sent === null || sent === undefined || sent === saved;

/** Whether the saved delivery is what the form sends now. */
function sameContent(saved: Dispatch, sent: CreateDispatchInput): boolean {
  return (
    (sent.dispatchNumber === undefined || text(sent.dispatchNumber) === saved.dispatchNumber) &&
    sent.rentalOrderId === saved.rentalOrderId &&
    day(sent.dispatchDate) === day(saved.dispatchDate) &&
    sent.deliveryMethod === saved.deliveryMethod &&
    text(sent.vehicleNumber) === text(saved.vehicleNumber) &&
    text(sent.driverName) === text(saved.driverName) &&
    text(sent.driverPhone) === text(saved.driverPhone) &&
    text(sent.deliveryAddress) === text(saved.deliveryAddress) &&
    text(sent.remarks) === text(saved.remarks) &&
    sent.items.length === saved.items.length &&
    sent.items.every((item) =>
      saved.items.some(
        (line) =>
          item.productId === line.productId &&
          (!item.rentalOrderItemId || item.rentalOrderItemId === line.rentalOrderItemId) &&
          item.quantity === line.quantity &&
          sameSplit(item.ownedQuantity, line.ownedQuantity) &&
          sameSplit(item.externalQuantity, line.externalQuantity) &&
          text(item.notes) === text(line.notes),
      ),
    )
  );
}

function buildExternalRemainingByItem(
  agreement: ExternalRentalAgreement | null,
  claimedExternal: ReadonlyMap<string, number>,
): Map<string, number> {
  const remaining = new Map<string, number>();

  if (agreement === null) {
    return remaining;
  }

  for (const item of agreement.items) {
    const claimed = claimedExternal.get(item.rentalOrderItemId) ?? 0;
    remaining.set(
      item.rentalOrderItemId,
      Math.max(0, item.quantityAllocated - claimed),
    );
  }

  return remaining;
}

export class CreateDispatchService {
  constructor(
    private readonly transactionRunner: IDispatchTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(input: CreateDispatchInput): Promise<DispatchDto> {
    const data = parseRequest(CreateDispatchSchema, input);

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
   * The delivery an earlier try of this save already stored, or null. If it
   * differs from what is sent now, it is refused rather than answered as if
   * the new details were saved.
   */
  private async findEarlierSave(data: CreateDispatchInput): Promise<DispatchDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ dispatchRepository, userId }) => {
      const saved = await dispatchRepository.findById(toDispatchId(id));
      if (saved === null || userId === undefined || saved.createdById !== userId) {
        return null;
      }

      if (saved.status === "CANCELLED" || !sameContent(saved, data)) {
        throw new ConflictError({
          message: `This delivery was already saved as ${saved.dispatchNumber}. Your latest changes are not in it.`,
          details: { savedId: saved.id, dispatchNumber: saved.dispatchNumber },
        });
      }

      return toDispatchDto(saved);
    });
  }

  private async create(data: CreateDispatchInput): Promise<DispatchDto> {
    const dispatchNumber = await resolveDocumentCode(
      this.numberSequences,
      "DISPATCH",
      data.dispatchNumber,
    );

    return this.transactionRunner.run(
      async ({
        dispatchRepository,
        rentalOrderRepository,
        externalRentalRepository,
        auditLogger,
        userId,
      }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create dispatch",
          });
        }

        const createData = toCreateDispatchData(
          { ...data, dispatchNumber },
          toUserId(userId),
        );

        try {
          Dispatch.create(createData);
        } catch (error) {
          if (error instanceof DispatchInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          throw error;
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

        await rentalOrderRepository.lockForDispatchClaim(rentalOrder.id);

        const claimedSources =
          await dispatchRepository.sumClaimedSourceQuantitiesByRentalOrderId(
            rentalOrder.id,
          );

        const agreement = await externalRentalRepository.findActiveByRentalOrderId(
          rentalOrder.id,
        );
        const externalRemaining = buildExternalRemainingByItem(
          agreement,
          claimedSources.external,
        );

        const resolvedItems = validateRentalOrderForDispatch(
          rentalOrder,
          createData.items,
          new Map(claimedSources.owned),
          externalRemaining,
        );

        const existing = await dispatchRepository.findByDispatchNumber(
          createData.dispatchNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Dispatch number already exists",
            details: { dispatchNumber: createData.dispatchNumber },
          });
        }

        const dispatch = await dispatchRepository.create({
          ...createData,
          items: resolvedItems,
        });

        await auditLogger.log({
          module: DISPATCH_MODULE,
          entityName: DISPATCH_ENTITY_NAME,
          recordId: dispatch.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toDispatchAuditValues(dispatch),
        });

        return toDispatchDto(dispatch);
      },
    );
  }
}
