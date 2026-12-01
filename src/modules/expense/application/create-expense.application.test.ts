import { describe, expect, it, vi } from "vitest";

import type { ExpenseWriteScope } from "@/modules/expense/application/services/expense-transaction.runner";
import { CreateExpenseService } from "@/modules/expense/application/services/create-expense.service";
import type { CreateExpenseInput } from "@/modules/expense/application/schemas/expense.schemas";

import { EXPENSE_CATEGORY_ID, USER_ID } from "../tests/helpers/expense.fixtures";
import { InMemoryExpenseRepository } from "../tests/helpers/in-memory-expense.repository";
import { MockAuditLogger } from "../tests/helpers/mock-audit-logger";
import { createPassThroughTransactionRunner } from "../tests/helpers/transaction-test-runner";

const NEW_ID = "5b0f3a52-6a3d-4c1e-9a77-0d6c2f1b8e11";

const input: CreateExpenseInput = {
  id: NEW_ID,
  expenseNumber: "EXP-20261201-0001",
  expenseDate: new Date("2026-12-01T00:00:00.000Z"),
  categoryId: EXPENSE_CATEGORY_ID,
  expenseType: "MANUAL",
  amount: 50,
  paymentMethod: "CASH",
  vendorName: "Fuel station",
  description: "Diesel",
};

function setup() {
  const expenseRepository = new InMemoryExpenseRepository();
  const auditLogger = new MockAuditLogger();
  const as = (userId: string) =>
    new CreateExpenseService(
      createPassThroughTransactionRunner({
        expenseRepository,
        expenseCategoryRepository: { exists: async () => true },
        supplierRepository: undefined,
        auditLogger,
        userId,
      } as unknown as ExpenseWriteScope),
    );
  return { expenseRepository, auditLogger, as };
}

async function count(repository: InMemoryExpenseRepository) {
  return (await repository.findPaged({ page: 1, pageSize: 50 })).meta.total;
}

describe("CreateExpenseService: repeating a save with the same id", () => {
  it("returns the saved expense instead of making a second one", async () => {
    const { expenseRepository, auditLogger, as } = setup();
    const first = await as(USER_ID).execute(input);
    const again = await as(USER_ID).execute(input);

    expect(first.id).toBe(NEW_ID);
    expect(again).toEqual(first);
    expect(await count(expenseRepository)).toBe(1);
    expect(auditLogger.entries).toHaveLength(1);
  });

  it("refuses, naming the saved expense, when the amount changed since", async () => {
    const { expenseRepository, as } = setup();
    await as(USER_ID).execute(input);

    await expect(as(USER_ID).execute({ ...input, amount: 40 })).rejects.toMatchObject({
      httpStatus: 409,
      details: { savedId: NEW_ID, expenseNumber: "EXP-20261201-0001" },
    });
    expect(await count(expenseRepository)).toBe(1);
  });

  it("returns the expense when the same save finished while this one was running", async () => {
    const { expenseRepository, as } = setup();
    const realCreate = expenseRepository.create.bind(expenseRepository);
    vi.spyOn(expenseRepository, "create").mockImplementationOnce(async (data) => {
      await realCreate(data);
      throw new Error("unique violation");
    });

    expect((await as(USER_ID).execute(input)).id).toBe(NEW_ID);
    expect(await count(expenseRepository)).toBe(1);
  });

  it("does not hand another person's expense back", async () => {
    const { as } = setup();
    await as(USER_ID).execute(input);

    await expect(
      as("7c1d1d52-2a3d-4c1e-9a77-0d6c2f1b8e22").execute(input),
    ).rejects.not.toHaveProperty("details.savedId");
  });

  it("keeps saving separate expenses when no id is sent", async () => {
    const { expenseRepository, as } = setup();
    const withoutId: CreateExpenseInput = { ...input, id: undefined };
    await as(USER_ID).execute(withoutId);
    await as(USER_ID).execute({ ...withoutId, expenseNumber: "EXP-20261201-0002" });
    expect(await count(expenseRepository)).toBe(2);
  });
});
