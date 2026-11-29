import { describe, expect, it } from "vitest";

import { DEFAULT_ACCOUNT_CODES } from "@/modules/accounting/domain/default-account-codes.constants";
import { InMemoryAccountRepository } from "@/modules/accounting/tests/helpers/in-memory-account.repository";
import { InMemoryJournalEntryRepository } from "@/modules/accounting/tests/helpers/in-memory-journal-entry.repository";
import type { UserId } from "@/shared/domain/ids";

import {
  postAdvanceKeptAsFeeJournal,
  postAdvanceReceivedJournal,
  postAdvanceRefundedJournal,
  postPaymentReceivedJournal,
  voidOperationalJournals,
} from "./operational-journal-posting.service";

const USER = "11111111-1111-4111-8111-111111111111" as UserId;
const DATE = new Date("2026-11-29T00:00:00.000Z");

function setup() {
  const accountRepository = new InMemoryAccountRepository();
  const journalEntryRepository = new InMemoryJournalEntryRepository();
  return {
    accountRepository,
    journalEntryRepository,
    deps: { accountRepository, journalEntryRepository, userId: USER },
  };
}

async function codeOf(accountRepository: InMemoryAccountRepository, id: string) {
  const all = await accountRepository.findPaged({ page: 1, pageSize: 100 });
  return all.items.find((account) => account.id === id)?.accountCode;
}

describe("advance journals", () => {
  it("takes an advance as money in and a customer-advances liability, not income", async () => {
    const { deps, accountRepository } = setup();

    const entry = await postAdvanceReceivedJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      advanceDate: DATE,
      amount: 5000,
      paymentMethod: "CASH",
    });

    expect(entry).not.toBeNull();
    const lines = entry!.lines;
    expect(lines).toHaveLength(2);
    const debit = lines.find((line) => line.debit > 0)!;
    const credit = lines.find((line) => line.credit > 0)!;
    expect(debit.debit).toBe(5000);
    expect(credit.credit).toBe(5000);
    expect(await codeOf(accountRepository, debit.accountId)).toBe(DEFAULT_ACCOUNT_CODES.CASH);
    expect(await codeOf(accountRepository, credit.accountId)).toBe(
      DEFAULT_ACCOUNT_CODES.CUSTOMER_ADVANCES,
    );
  });

  it("uses an advance on a bill without moving any money", async () => {
    const { deps, accountRepository } = setup();

    const entry = await postPaymentReceivedJournal(deps, {
      paymentId: "pay-1",
      paymentNumber: "PAY-00001",
      paymentDate: DATE,
      amount: 3000,
      paymentMethod: "CASH",
      fundedByAdvance: true,
    });

    const lines = entry!.lines;
    const debit = lines.find((line) => line.debit > 0)!;
    const credit = lines.find((line) => line.credit > 0)!;
    expect(debit.debit).toBe(3000);
    expect(credit.credit).toBe(3000);
    expect(await codeOf(accountRepository, debit.accountId)).toBe(
      DEFAULT_ACCOUNT_CODES.CUSTOMER_ADVANCES,
    );
    expect(await codeOf(accountRepository, credit.accountId)).toBe(
      DEFAULT_ACCOUNT_CODES.ACCOUNTS_RECEIVABLE,
    );
  });

  it("still takes a normal payment into cash", async () => {
    const { deps, accountRepository } = setup();

    const entry = await postPaymentReceivedJournal(deps, {
      paymentId: "pay-2",
      paymentNumber: "PAY-00002",
      paymentDate: DATE,
      amount: 1000,
      paymentMethod: "CASH",
    });

    const debit = entry!.lines.find((line) => line.debit > 0)!;
    expect(await codeOf(accountRepository, debit.accountId)).toBe(DEFAULT_ACCOUNT_CODES.CASH);
  });

  it("leaves no advance liability once the whole advance is used", async () => {
    const { deps, accountRepository, journalEntryRepository } = setup();

    await postAdvanceReceivedJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      advanceDate: DATE,
      amount: 5000,
    });
    await postPaymentReceivedJournal(deps, {
      paymentId: "pay-1",
      paymentNumber: "PAY-00001",
      paymentDate: DATE,
      amount: 5000,
      fundedByAdvance: true,
    });

    const entries = (await journalEntryRepository.findPaged({ page: 1, pageSize: 50 })).items;
    const balanceByCode = new Map<string, number>();
    for (const entry of entries) {
      for (const line of entry.lines) {
        const code = (await codeOf(accountRepository, line.accountId))!;
        balanceByCode.set(code, (balanceByCode.get(code) ?? 0) + line.debit - line.credit);
      }
    }
    // Every entry balances, and the advances account nets to zero.
    expect([...balanceByCode.values()].reduce((sum, value) => sum + value, 0)).toBe(0);
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.CUSTOMER_ADVANCES)).toBe(0);
    // Money in the till, and the customer's invoice balance reduced.
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.CASH)).toBe(5000);
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.ACCOUNTS_RECEIVABLE)).toBe(-5000);
  });

  it("cancels an advance's entry when the advance is cancelled", async () => {
    const { deps, journalEntryRepository } = setup();

    await postAdvanceReceivedJournal(deps, {
      advanceId: "adv-9",
      advanceNumber: "ADV-00009",
      advanceDate: DATE,
      amount: 700,
    });

    expect(await voidOperationalJournals(journalEntryRepository, "OTHER", "adv-9")).toBe(1);
    expect(await voidOperationalJournals(journalEntryRepository, "OTHER", "adv-9")).toBe(0);
  });

  it("pays an advance back out of the same cash or bank account type", async () => {
    const { deps, accountRepository } = setup();

    const entry = await postAdvanceRefundedJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      refundDate: DATE,
      amount: 4000,
      paymentMethod: "BANK_TRANSFER",
    });

    const debit = entry!.lines.find((line) => line.debit > 0)!;
    const credit = entry!.lines.find((line) => line.credit > 0)!;
    expect(debit.debit).toBe(4000);
    expect(credit.credit).toBe(4000);
    expect(await codeOf(accountRepository, debit.accountId)).toBe(
      DEFAULT_ACCOUNT_CODES.CUSTOMER_ADVANCES,
    );
    // No bank account set up, so it falls back to the main cash account.
    expect(await codeOf(accountRepository, credit.accountId)).toBe(DEFAULT_ACCOUNT_CODES.CASH);
  });

  it("turns a kept advance into cancellation-fee income", async () => {
    const { deps, accountRepository } = setup();

    const entry = await postAdvanceKeptAsFeeJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      date: DATE,
      amount: 1000,
    });

    const credit = entry!.lines.find((line) => line.credit > 0)!;
    expect(credit.credit).toBe(1000);
    expect(await codeOf(accountRepository, credit.accountId)).toBe(
      DEFAULT_ACCOUNT_CODES.CANCELLATION_FEES,
    );
  });

  it("clears the advance completely when the order is cancelled with a fee", async () => {
    const { deps, accountRepository, journalEntryRepository } = setup();

    await postAdvanceReceivedJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      advanceDate: DATE,
      amount: 5000,
    });
    await postAdvanceKeptAsFeeJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      date: DATE,
      amount: 1000,
    });
    await postAdvanceRefundedJournal(deps, {
      advanceId: "adv-1",
      advanceNumber: "ADV-00001",
      refundDate: DATE,
      amount: 4000,
    });

    const entries = (await journalEntryRepository.findPaged({ page: 1, pageSize: 50 })).items;
    expect(entries).toHaveLength(3);
    const balanceByCode = new Map<string, number>();
    for (const entry of entries) {
      for (const line of entry.lines) {
        const code = (await codeOf(accountRepository, line.accountId))!;
        balanceByCode.set(code, (balanceByCode.get(code) ?? 0) + line.debit - line.credit);
      }
    }
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.CUSTOMER_ADVANCES)).toBe(0);
    // 5,000 came in and 4,000 went back: the 1,000 fee stays in the till.
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.CASH)).toBe(1000);
    // ...and is counted as income.
    expect(balanceByCode.get(DEFAULT_ACCOUNT_CODES.CANCELLATION_FEES)).toBe(-1000);
  });
});
