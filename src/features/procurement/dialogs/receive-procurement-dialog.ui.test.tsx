import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProcurementResponse } from "../types";
import { ReceiveProcurementDialog } from "./receive-procurement-dialog";

const mocks = vi.hoisted(() => ({ receive: vi.fn() }));

vi.mock("../hooks", () => ({
  useReceiveProcurement: () => ({ mutateAsync: mocks.receive, isPending: false }),
  useProcurementFilterOptions: () => ({ productLabelById: new Map([["p1", "Chair"]]) }),
}));

const procurement = {
  id: "po-1",
  poNumber: "PO-00001",
  items: [
    {
      id: "i1",
      productId: "880e8400-e29b-41d4-a716-446655440010",
      quantity: 10,
      unitCost: 5,
      receivedQuantity: 0,
    },
  ],
} as unknown as ProcurementResponse;

describe("Receive goods window", () => {
  const onOpenChange = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    render(<ReceiveProcurementDialog procurement={procurement} open onOpenChange={onOpenChange} />);
  });
  const click = () => fireEvent.click(screen.getByRole("button", { name: "Receive goods" }));
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  const receiptIds = () =>
    mocks.receive.mock.calls.map(
      ([call]) => (call as { payload: { receiptId: string } }).payload.receiptId,
    );

  it("sends a double click once", async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.receive.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    click();
    click();
    await waitFor(() => expect(mocks.receive).toHaveBeenCalled());
    await settle();
    finish({ id: "po-1" });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(mocks.receive).toHaveBeenCalledTimes(1);
  });

  it("closes when an earlier try already received the goods", async () => {
    mocks.receive.mockRejectedValue(
      Object.assign(new Error("x"), { details: { savedId: "po-1" } }),
    );
    click();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("uses a new receipt for the next delivery", async () => {
    mocks.receive.mockResolvedValue({ id: "po-1" });
    click();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1));
    click();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(2));
    const [first, second] = receiptIds();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).not.toBe(first);
  });
});
