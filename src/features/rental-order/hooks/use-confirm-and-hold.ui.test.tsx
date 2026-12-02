import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useConfirmAndHold } from "./use-confirm-and-hold";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  availability: vi.fn(),
  reserve: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: mocks.success, warning: mocks.warning } }));
vi.mock("../services/rental-order.service", () => ({
  confirmRentalOrder: mocks.confirm,
  getDateAwareAvailability: mocks.availability,
  reserveRentalOrder: mocks.reserve,
}));

const order = {
  id: "order-1",
  orderNumber: "RO-00001",
  warehouseId: "w",
  startDate: "2026-12-10",
  endDate: "2026-12-11",
  items: [{ productId: "chair", quantity: 1300, reservedQuantity: 0 }],
} as never;

function run(hold = true) {
  const client = new QueryClient();
  const { result } = renderHook(() => useConfirmAndHold(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return result.current(order, { hold });
}

describe("useConfirmAndHold", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.confirm.mockResolvedValue({});
    mocks.reserve.mockResolvedValue({});
  });

  it("confirms, keeps aside what is in stock and says what is short", async () => {
    mocks.availability.mockResolvedValue({ productId: "chair", bookableQuantity: 800 });
    await run();
    expect(mocks.confirm).toHaveBeenCalledWith("order-1");
    expect(mocks.reserve).toHaveBeenCalledWith("order-1", { items: [{ productId: "chair", quantity: 800 }] });
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining("500 are short"), expect.anything());
  });

  it("says all are kept aside when stock allows", async () => {
    mocks.availability.mockResolvedValue({ productId: "chair", bookableQuantity: 5000 });
    await run();
    expect(mocks.success).toHaveBeenCalledWith(expect.stringContaining("all 1,300 items are kept aside"));
  });

  it("stops with a warning, never an error, when confirming fails", async () => {
    mocks.confirm.mockRejectedValue(new Error("not enough stock"));
    await expect(run()).resolves.toBeUndefined();
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining("not enough stock"), expect.anything());
  });

  it("only confirms when holding stock is not allowed", async () => {
    await run(false);
    expect(mocks.availability).not.toHaveBeenCalled();
    expect(mocks.success).toHaveBeenCalledWith(expect.stringContaining("saved and confirmed"));
  });
});

describe("useConfirmAndHold, product not stocked here", () => {
  it("counts it as short instead of failing", async () => {
    vi.resetAllMocks();
    mocks.confirm.mockResolvedValue({});
    mocks.availability.mockRejectedValue(new Error("Inventory not found for product and warehouse"));
    await run();
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining("0 of 1,300"), expect.anything());
  });
});
