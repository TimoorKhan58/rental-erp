import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CreateCustomerDialog } from "./create-customer-dialog";

const mocks = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn(), formError: vi.fn() }));

vi.mock("../hooks", () => ({
  useCreateCustomer: () => ({ mutateAsync: mocks.create, isPending: false }),
}));
vi.mock("../services", () => ({ getCustomer: mocks.get }));
vi.mock("../mappers", () => ({ toCreateCustomerPayload: () => ({ name: "Ali" }) }));
vi.mock("../forms", () => ({
  CustomerForm: ({ onSubmit }: { onSubmit: (values: unknown) => Promise<void> }) => (
    <button type="button" onClick={() => void onSubmit({}).catch(mocks.formError)}>
      Add customer
    </button>
  ),
}));

describe("New customer window", () => {
  const onCreated = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.create.mockResolvedValue({ id: "cus-1" });
    render(<CreateCustomerDialog open onOpenChange={vi.fn()} onCreated={onCreated} />);
  });
  const click = () => fireEvent.click(screen.getByRole("button", { name: "Add customer" }));
  const sentIds = () => mocks.create.mock.calls.map(([payload]) => (payload as { id: string }).id);

  it("sends a double click once", async () => {
    click();
    click();
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ id: "cus-1" }));
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("sends the same id after a lost reply, and a new one for the next customer", async () => {
    mocks.create.mockRejectedValueOnce(new Error("offline"));
    click();
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    click();
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    click();
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(2));
    const [first, second, third] = sentIds();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it("uses the customer an earlier try saved when the form changed since", async () => {
    mocks.create.mockRejectedValue(
      Object.assign(new Error("already saved"), { details: { savedId: "cus-9" } }),
    );
    mocks.get.mockResolvedValue({ id: "cus-9" });
    click();
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ id: "cus-9" }));
  });
});
