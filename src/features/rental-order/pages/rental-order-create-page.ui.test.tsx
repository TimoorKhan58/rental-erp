import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RentalOrderCreatePage } from "./rental-order-create-page";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  create: vi.fn(),
  confirmAndHold: vi.fn(),
  formError: vi.fn(),
  bookInAdvance: true,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/layout", () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PageHeader: () => null,
}));
vi.mock("../hooks", () => ({
  useCreateRentalOrder: () => ({ mutateAsync: mocks.create, isPending: false }),
  useRentalOrderPermissions: () => ({ canConfirm: true, canReserve: true }),
}));
vi.mock("../hooks/use-confirm-and-hold", () => ({ useConfirmAndHold: () => mocks.confirmAndHold }));
vi.mock("../mappers", () => ({ toCreateRentalOrderPayload: (values: unknown) => values }));
vi.mock("../forms", () => ({
  RentalOrderForm: ({ onSubmit }: { onSubmit: (values: unknown) => Promise<void> }) => (
    <button
      type="button"
      onClick={() => void onSubmit({ bookInAdvance: mocks.bookInAdvance }).catch(mocks.formError)}
    >
      Save
    </button>
  ),
}));

describe("New order: create, then confirm and hold stock", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.bookInAdvance = true;
    mocks.create.mockResolvedValue({ id: "order-1", orderNumber: "RO-00001" });
    mocks.confirmAndHold.mockResolvedValue(undefined);
  });

  const save = () => {
    render(<RentalOrderCreatePage />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  };

  it("confirms and holds the stock, then opens the order", async () => {
    save();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/rental-orders/order-1"));
    expect(mocks.confirmAndHold).toHaveBeenCalledWith(
      expect.objectContaining({ id: "order-1" }),
      { hold: true },
    );
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.formError).not.toHaveBeenCalled();
  });

  it("saves a draft without confirming", async () => {
    mocks.bookInAdvance = false;
    save();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/rental-orders/order-1"));
    expect(mocks.confirmAndHold).not.toHaveBeenCalled();
  });

  it("sends the same id again when a save is retried", async () => {
    mocks.bookInAdvance = false;
    mocks.create.mockRejectedValueOnce(new Error("connection lost"));
    save();
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/rental-orders/order-1"));

    const ids = mocks.create.mock.calls.map(([payload]) => (payload as { id: string }).id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(ids[1]).toBe(ids[0]);
  });

  it("opens the order an earlier try saved when the form changed since", async () => {
    mocks.create.mockRejectedValue(
      Object.assign(new Error("already saved"), { details: { savedOrderId: "order-9" } }),
    );
    save();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/rental-orders/order-9"));
    expect(mocks.confirmAndHold).not.toHaveBeenCalled();
    expect(mocks.formError).not.toHaveBeenCalled();
  });

  it("stays on the form when the order itself could not be saved", async () => {
    mocks.create.mockRejectedValue(new Error("offline"));
    save();
    await waitFor(() => expect(mocks.formError).toHaveBeenCalled());
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.confirmAndHold).not.toHaveBeenCalled();
  });
});
