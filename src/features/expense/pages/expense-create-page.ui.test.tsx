import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpenseCreatePage } from "./expense-create-page";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  create: vi.fn(),
  submit: vi.fn(),
  approve: vi.fn(),
  pay: vi.fn(),
  formError: vi.fn(),
  numbers: 0,
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/components/layout", () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PageHeader: () => null,
}));
vi.mock("../hooks", () => {
  const mutation = (mutateAsync: unknown) => () => ({ mutateAsync, isPending: false });
  return {
    useCreateExpense: mutation(mocks.create),
    useSubmitExpense: mutation(mocks.submit),
    useApproveExpense: mutation(mocks.approve),
    usePayExpense: mutation(mocks.pay),
  };
});
vi.mock("../mappers", () => ({
  // A new automatic number on every call, like the real one.
  toCreateExpensePayload: () => ({ expenseNumber: `EXP-${(mocks.numbers += 1)}`, amount: 5 }),
}));
vi.mock("../forms", () => ({
  ExpenseForm: (props: {
    onSubmit: (values: unknown) => Promise<void>;
    onSubmitAndPay: (values: unknown) => Promise<void>;
  }) => (
    <>
      <button type="button" onClick={() => void props.onSubmit({}).catch(mocks.formError)}>
        Draft
      </button>
      <button type="button" onClick={() => void props.onSubmitAndPay({}).catch(mocks.formError)}>
        Paid
      </button>
    </>
  ),
}));

describe("Add an expense: saving", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.numbers = 0;
    mocks.create.mockResolvedValue({ id: "exp-1" });
  });

  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const opened = (id: string) =>
    waitFor(() => expect(mocks.push).toHaveBeenCalledWith(`/expenses/${id}`));

  it("pays once for a double click on Save and mark paid", async () => {
    render(<ExpenseCreatePage />);
    click("Paid");
    click("Paid");
    await opened("exp-1");
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.pay).toHaveBeenCalledTimes(1);
  });

  it("sends the same id and number again after a failed save", async () => {
    mocks.create.mockRejectedValueOnce(new Error("connection lost"));
    render(<ExpenseCreatePage />);
    click("Paid");
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    click("Paid");
    await opened("exp-1");

    const [first, second] = mocks.create.mock.calls.map(
      ([payload]) => payload as { id: string; expenseNumber: string },
    );
    expect(second).toEqual(first);
    expect(mocks.pay).toHaveBeenCalledTimes(1);
  });

  it("tries a new number when the automatic one is taken", async () => {
    mocks.create.mockRejectedValueOnce(Object.assign(new Error("taken"), { status: 409 }));
    render(<ExpenseCreatePage />);
    click("Draft");
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    click("Draft");
    await opened("exp-1");
    const numbers = mocks.create.mock.calls.map(
      ([payload]) => (payload as { expenseNumber: string }).expenseNumber,
    );
    expect(numbers[1]).not.toBe(numbers[0]);
  });

  it("opens the expense an earlier try saved, without paying it, when the form changed", async () => {
    mocks.create.mockRejectedValue(
      Object.assign(new Error("saved"), { status: 409, details: { savedId: "exp-9" } }),
    );
    render(<ExpenseCreatePage />);
    click("Paid");
    await opened("exp-9");
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.pay).not.toHaveBeenCalled();
  });

  it("opens the saved expense when a later step fails", async () => {
    mocks.approve.mockRejectedValue(new Error("not allowed"));
    render(<ExpenseCreatePage />);
    click("Paid");
    await opened("exp-1");
    expect(mocks.pay).not.toHaveBeenCalled();
  });
});
