import { expect, it, vi } from "vitest";
import type { RepositoryRunner } from "@/shared/infrastructure/database";
import { PrismaFinancialReportRepository } from "./prisma-financial-report.repository";

it("reconciles trend points with the P&L, including reversed income and excluding assets", async () => {
  const line = (
    accountId: string,
    debit: number,
    credit: number,
    day: number,
  ) => ({
    accountId,
    debit,
    credit,
    journalEntry: { journalDate: new Date(Date.UTC(2026, 0, day)) },
  });
  const db = {
    account: {
      findMany: async () =>
        ["INCOME", "EXPENSE", "ASSET"].map((id) => ({
          id,
          accountCode: id,
          accountType: id,
        })),
    },
    journalEntryLine: {
      findMany: vi.fn(async () => [
        line("INCOME", 0, 120, 1),
        line("EXPENSE", 20, 0, 1),
        line("INCOME", 10, 0, 2),
        line("ASSET", 120, 0, 1),
      ]),
    },
  } as unknown as RepositoryRunner["db"];
  const runner: RepositoryRunner = {
    db,
    run: (fn) => fn(db),
    withTransaction: () => runner,
  };
  const report = await new PrismaFinancialReportRepository(
    runner,
  ).getProfitLoss({
    dateFrom: new Date("2026-01-01"),
    dateTo: new Date("2026-01-02"),
    trend: "daily",
  });
  expect(report.netProfit).toBe(90);
  expect(report.trend).toEqual([
    { period: "2026-01-01", revenue: 120, expenses: 20 },
    { period: "2026-01-02", revenue: -10, expenses: 0 },
  ]);
  expect(db.journalEntryLine.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        journalEntry: expect.objectContaining({ status: "POSTED" }),
      }),
    }),
  );
});
