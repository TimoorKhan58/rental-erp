import {
  Expense,
  ExpenseEligibilityError,
  ExpenseInvariantError,
} from "@/modules/expense/domain";
import { parseRequest } from "@/shared/application/validation";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableError,
} from "@/shared/infrastructure/errors";

import type { CreateExpenseData } from "@/modules/expense/domain/expense.types";

import type { ExpenseDto } from "../dtos/expense.dto";
import {
  toCreateExpenseData,
  toExpenseCategoryId,
  toExpenseDto,
  toExpenseId,
  toSupplierId,
  toUserId,
} from "../mappers/expense.mapper";
import {
  CreateExpenseSchema,
  type CreateExpenseInput,
} from "../schemas/expense.schemas";
import { toExpenseAuditValues } from "./expense-audit.mapper";
import { validateSupplierForExpense } from "./expense-supplier.validation";
import {
  EXPENSE_ENTITY_NAME,
  EXPENSE_MODULE,
} from "./expense-service.constants";
import type { IExpenseTransactionRunner } from "./expense-transaction.runner";

/** Everything the form can set, in one comparable form. */
function expenseContent(expense: Omit<CreateExpenseData, "id" | "recordedById">) {
  return JSON.stringify([
    expense.expenseNumber,
    expense.expenseDate.toISOString().slice(0, 10),
    expense.categoryId,
    expense.expenseType,
    expense.amount.toFixed(2),
    expense.paymentMethod ?? "",
    expense.supplierId ?? "",
    expense.vendorName ?? "",
    expense.description,
    expense.notes ?? "",
    expense.attachmentRef ?? "",
    expense.referenceNumber ?? "",
  ]);
}

export class CreateExpenseService {
  constructor(
    private readonly transactionRunner: IExpenseTransactionRunner,
  ) {}

  async execute(input: CreateExpenseInput): Promise<ExpenseDto> {
    const data = parseRequest(CreateExpenseSchema, input);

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
   * The expense an earlier try of this save already stored, or null. If it
   * differs from what is sent now, it is refused rather than answered as if
   * the new details were saved.
   */
  private async findEarlierSave(data: CreateExpenseInput): Promise<ExpenseDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ expenseRepository, userId }) => {
      const expense = await expenseRepository.findById(toExpenseId(id));
      // Only the person who saved it is retrying; anyone else gets a plain conflict.
      if (expense === null || userId === undefined || expense.recordedById !== userId) {
        return null;
      }

      if (
        expense.status === "REJECTED" ||
        !this.sameContent(expense, toCreateExpenseData(data, toUserId(userId)))
      ) {
        throw new ConflictError({
          message: `This expense was already saved as ${expense.expenseNumber}. Your latest changes are not in it.`,
          details: { savedId: expense.id, expenseNumber: expense.expenseNumber },
        });
      }

      return toExpenseDto(expense);
    });
  }

  private sameContent(saved: Expense, sent: CreateExpenseData): boolean {
    try {
      return expenseContent(saved) === expenseContent(Expense.create(sent));
    } catch {
      // What is sent now is not even a valid expense, so it was changed.
      return false;
    }
  }

  private async create(data: CreateExpenseInput): Promise<ExpenseDto> {
    return this.transactionRunner.run(
      async ({
        expenseRepository,
        expenseCategoryRepository,
        supplierRepository,
        auditLogger,
        userId,
      }) => {
        if (userId === undefined) {
          throw new UnauthorizedError({
            message: "User context is required to create expense",
          });
        }

        const createData = toCreateExpenseData(data, toUserId(userId));

        try {
          Expense.create(createData);
        } catch (error) {
          if (error instanceof ExpenseInvariantError) {
            throw new UnprocessableError({
              message: error.message,
              details: { field: error.field },
            });
          }

          if (error instanceof ExpenseEligibilityError) {
            throw new UnprocessableError({
              message: error.message,
            });
          }

          throw error;
        }

        const categoryExists = await expenseCategoryRepository.exists(
          toExpenseCategoryId(data.categoryId),
        );

        if (!categoryExists) {
          throw new NotFoundError({
            message: "Expense category not found",
            details: { categoryId: data.categoryId },
          });
        }

        if (data.expenseType === "VENDOR" && data.supplierId) {
          await validateSupplierForExpense(
            supplierRepository,
            toSupplierId(data.supplierId),
          );
        }

        const existing = await expenseRepository.findByExpenseNumber(
          createData.expenseNumber,
        );

        if (existing !== null) {
          throw new ConflictError({
            message: "Expense number already exists",
            details: { expenseNumber: createData.expenseNumber },
          });
        }

        const expense = await expenseRepository.create(createData);

        await auditLogger.log({
          module: EXPENSE_MODULE,
          entityName: EXPENSE_ENTITY_NAME,
          recordId: expense.id,
          action: "CREATE",
          status: "SUCCESS",
          newValues: toExpenseAuditValues(expense),
        });

        return toExpenseDto(expense);
      },
    );
  }
}
