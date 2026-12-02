import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSendNow } from "./use-send-now";

const mocks = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn(), complete: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, warning: mocks.warning } }));
vi.mock("../services/dispatch.service", () => ({ getDispatch: mocks.get, updateDispatch: mocks.update, completeDispatch: mocks.complete }));

const dispatch = { id: "d-1", dispatchNumber: "DSP-1", status: "DRAFT" };
function run() {
  const client = new QueryClient();
  const { result } = renderHook(() => useSendNow(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return result.current(dispatch as never);
}

describe("useSendNow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.get.mockResolvedValue(dispatch);
    mocks.update.mockResolvedValue({ ...dispatch, status: "READY" });
    mocks.complete.mockResolvedValue({ ...dispatch, status: "COMPLETED" });
  });

  it("marks it ready and sent", async () => {
    await expect(run()).resolves.toBe(true);
    expect(mocks.update).toHaveBeenCalledWith("d-1", { markReady: true });
    expect(mocks.complete).toHaveBeenCalledWith("d-1");
  });

  it("skips ready when an earlier try got there", async () => {
    mocks.get.mockResolvedValue({ ...dispatch, status: "READY" });
    await run();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.complete).toHaveBeenCalled();
  });

  it("warns and stays on the dispatch when sending is refused", async () => {
    mocks.complete.mockRejectedValue(new Error("not enough stock"));
    await expect(run()).resolves.toBe(false);
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining("not enough stock"), expect.anything());
  });
});
