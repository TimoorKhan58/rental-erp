import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrderAdvancesView } from "./order-advances-card";
import type { AdvanceResponse, OrderAdvancesResponse } from "./types";

function advance(overrides: Partial<AdvanceResponse> = {}): AdvanceResponse {
  return {
    id: "a1",
    advanceNumber: "ADV-00001",
    rentalOrderId: "o1",
    customerId: "c1",
    advanceDate: "2026-11-29T00:00:00.000Z",
    paymentMethod: "CASH",
    amount: 5000,
    appliedAmount: 0,
    remainingAmount: 5000,
    referenceNumber: null,
    notes: null,
    status: "ACTIVE",
    createdAt: "2026-11-29T00:00:00.000Z",
    ...overrides,
  };
}

function data(items: AdvanceResponse[]): OrderAdvancesResponse {
  const active = items.filter((item) => item.status === "ACTIVE");
  return {
    items,
    totalAmount: active.reduce((sum, item) => sum + item.amount, 0),
    appliedAmount: active.reduce((sum, item) => sum + item.appliedAmount, 0),
    remainingAmount: active.reduce((sum, item) => sum + item.remainingAmount, 0),
  };
}

const noop = () => undefined;

describe("OrderAdvancesView", () => {
  it("says when no advance was taken and offers to take one", () => {
    const onTake = vi.fn();
    render(
      <OrderAdvancesView
        data={data([])}
        isLoading={false}
        canCreate
        canVoid
        onTake={onTake}
        onVoid={noop}
      />,
    );
    expect(screen.getByText("No advance taken for this order.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /take an advance/i }));
    expect(onTake).toHaveBeenCalled();
  });

  it("shows what is still held and lets an unused advance be cancelled", () => {
    const onVoid = vi.fn();
    const item = advance();
    render(
      <OrderAdvancesView
        data={data([item])}
        isLoading={false}
        canCreate
        canVoid
        onTake={noop}
        onVoid={onVoid}
      />,
    );
    expect(screen.getByText(/ADV-00001/)).toBeInTheDocument();
    expect(screen.getByText(/still held for the bill/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onVoid).toHaveBeenCalledWith(item);
  });

  it("does not offer to cancel an advance that is already used on a bill", () => {
    render(
      <OrderAdvancesView
        data={data([advance({ appliedAmount: 2000, remainingAmount: 3000 })])}
        isLoading={false}
        canCreate
        canVoid
        onTake={noop}
        onVoid={noop}
      />,
    );
    expect(screen.getByText(/used on the bill/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("hides the take button without permission and ignores cancelled advances", () => {
    render(
      <OrderAdvancesView
        data={data([advance({ status: "VOID" })])}
        isLoading={false}
        canCreate={false}
        canVoid={false}
        onTake={noop}
        onVoid={noop}
      />,
    );
    expect(screen.queryByRole("button", { name: /take an advance/i })).not.toBeInTheDocument();
    expect(screen.getByText("No advance taken for this order.")).toBeInTheDocument();
  });
});
