import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useBillNow, type BillNowChoice } from "./use-bill-now";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  issue: vi.fn(),
  create: vi.fn(),
  post: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, warning: mocks.warning } }));
vi.mock("../services/rental-invoice.service", () => ({ getRentalInvoice: mocks.get, issueRentalInvoice: mocks.issue }));
vi.mock("@/features/payment/services/payment.service", () => ({ createPayment: mocks.create, postPayment: mocks.post }));

const invoice = { id: "inv-1", invoiceNumber: "INV-1", customerId: "c", status: "DRAFT", balance: 5000 };
const choice: BillNowChoice = { issue: true, pay: "FULL", method: "CASH", amount: 0, paymentId: "pay-1", canPost: true };

function run(over: Partial<BillNowChoice> = {}) {
  const client = new QueryClient();
  const { result } = renderHook(() => useBillNow(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return result.current(invoice as never, { ...choice, ...over });
}

describe("useBillNow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.get.mockResolvedValue(invoice);
    mocks.issue.mockResolvedValue({ ...invoice, status: "ISSUED" });
    mocks.create.mockResolvedValue({ id: "pay-1", status: "PENDING" });
  });

  it("sends the invoice, records the full balance with the same id, and posts it", async () => {
    await run();
    expect(mocks.issue).toHaveBeenCalledWith("inv-1");
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ id: "pay-1", amount: 5000, paymentMethod: "CASH" }));
    expect(mocks.post).toHaveBeenCalledWith("pay-1");
    expect(mocks.success).toHaveBeenCalledWith(expect.stringContaining("paid in full"));
  });

  it("leaves the payment for someone allowed to post it", async () => {
    await run({ canPost: false });
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.success).toHaveBeenCalledWith(expect.stringContaining("waits to be posted"));
  });

  it("skips sending again when an earlier try already sent it", async () => {
    mocks.get.mockResolvedValue({ ...invoice, status: "ISSUED" });
    await run({ pay: "NONE" });
    expect(mocks.issue).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("warns instead of failing when a step is refused", async () => {
    mocks.issue.mockRejectedValue(new Error("closed period"));
    await expect(run()).resolves.toBeUndefined();
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining("closed period"), expect.anything());
  });
});
