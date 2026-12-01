import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PaymentCreatePage } from "./payment-create-page";

const mocks = vi.hoisted(() => ({ push: vi.fn(), create: vi.fn(), formError: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/layout", () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PageHeader: () => null,
}));
vi.mock("../hooks", () => ({
  useCreatePayment: () => ({ mutateAsync: mocks.create, isPending: false }),
}));
vi.mock("../mappers", () => ({ toCreatePaymentPayload: (values: unknown) => values }));
vi.mock("../forms", () => ({
  PaymentForm: ({ onSubmit }: { onSubmit: (values: unknown) => Promise<void> }) => (
    <button type="button" onClick={() => void onSubmit({ amount: 5 }).catch(mocks.formError)}>
      Save
    </button>
  ),
}));

describe("Receive a payment: saving", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.create.mockResolvedValue({ id: "pay-1" });
  });

  const click = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));

  it("sends one save for a double click", async () => {
    render(<PaymentCreatePage />);
    click();
    click();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/payments/pay-1"));
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("sends the same id again after a failed save", async () => {
    mocks.create.mockRejectedValueOnce(new Error("connection lost"));
    render(<PaymentCreatePage />);
    click();
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    click();
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    const ids = mocks.create.mock.calls.map(([payload]) => (payload as { id: string }).id);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
  });

  it("opens the payment an earlier try saved when the form changed since", async () => {
    mocks.create.mockRejectedValue(Object.assign(new Error("saved"), { details: { savedId: "pay-9" } }));
    render(<PaymentCreatePage />);
    click();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/payments/pay-9"));
    expect(mocks.formError).not.toHaveBeenCalled();
  });
});
