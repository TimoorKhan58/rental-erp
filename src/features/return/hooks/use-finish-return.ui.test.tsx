import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useFinishReturn } from "./use-finish-return";

const mocks = vi.hoisted(() => ({ get: vi.fn(), receive: vi.fn(), inspect: vi.fn(), complete: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, warning: mocks.warning } }));
vi.mock("../services/return.service", () => ({
  getReturn: mocks.get,
  receiveReturn: mocks.receive,
  inspectReturn: mocks.inspect,
  completeReturn: mocks.complete,
}));

const record = {
  id: "r-1",
  returnNumber: "RET-1",
  status: "DRAFT",
  items: [{ rentalOrderItemId: "line-1", returnedQuantity: 40, ownedQuantity: null, externalQuantity: null }],
};
function run(allGood: boolean) {
  const client = new QueryClient();
  const { result } = renderHook(() => useFinishReturn(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return result.current(record as never, { allGood });
}

describe("useFinishReturn", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.get.mockResolvedValue(record);
    mocks.receive.mockResolvedValue({ ...record, status: "RECEIVED" });
    mocks.inspect.mockResolvedValue({ ...record, status: "INSPECTED" });
    mocks.complete.mockResolvedValue({ ...record, status: "COMPLETED" });
  });

  it("receives, checks all as good and finishes", async () => {
    await expect(run(true)).resolves.toBe(true);
    expect(mocks.inspect).toHaveBeenCalledWith("r-1", {
      items: [expect.objectContaining({ rentalOrderItemId: "line-1", goodQuantity: 40, damagedQuantity: 0 })],
    });
    expect(mocks.complete).toHaveBeenCalledWith("r-1");
  });

  it("only receives when something is damaged or missing", async () => {
    await expect(run(false)).resolves.toBe(false);
    expect(mocks.receive).toHaveBeenCalled();
    expect(mocks.inspect).not.toHaveBeenCalled();
  });
});
