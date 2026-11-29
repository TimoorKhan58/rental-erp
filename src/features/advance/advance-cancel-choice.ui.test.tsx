import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  AdvanceCancelChoice,
  isCancellationFeeValid,
  parseCancellationFee,
} from "./advance-cancel-choice";

describe("cancellation fee numbers", () => {
  it("keeps nothing when refunding in full", () => {
    expect(parseCancellationFee("refund", "500", 4000)).toBe(0);
    expect(isCancellationFeeValid("refund", "", 4000)).toBe(true);
  });

  it("never keeps more than the advance or a negative amount", () => {
    expect(parseCancellationFee("keep", "999999", 4000)).toBe(4000);
    expect(parseCancellationFee("keep", "-5", 4000)).toBe(0);
    expect(parseCancellationFee("keep", "abc", 4000)).toBe(0);
    expect(parseCancellationFee("keep", "250.456", 4000)).toBe(250.46);
  });

  it("only accepts a fee that is above zero and within the advance", () => {
    expect(isCancellationFeeValid("keep", "", 4000)).toBe(false);
    expect(isCancellationFeeValid("keep", "0", 4000)).toBe(false);
    expect(isCancellationFeeValid("keep", "5000", 4000)).toBe(false);
    expect(isCancellationFeeValid("keep", "1000", 4000)).toBe(true);
  });
});

describe("AdvanceCancelChoice", () => {
  it("offers a full refund first and hides the fee box", () => {
    render(
      <AdvanceCancelChoice held={4000} mode="refund" onModeChange={() => {}} fee="" onFeeChange={() => {}} />,
    );
    expect(screen.getByText(/Refund all of it/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Fee to keep")).not.toBeInTheDocument();
  });

  it("shows what is kept and what is paid back once a fee is typed", () => {
    const onFeeChange = vi.fn();
    render(
      <AdvanceCancelChoice held={4000} mode="keep" onModeChange={() => {}} fee="1000" onFeeChange={onFeeChange} />,
    );
    expect(screen.getByText(/You keep/)).toHaveTextContent("1,000");
    expect(screen.getByText(/You keep/)).toHaveTextContent("3,000");
    fireEvent.change(screen.getByLabelText("Fee to keep"), { target: { value: "1500" } });
    expect(onFeeChange).toHaveBeenCalledWith("1500");
  });

  it("switches between the two choices", () => {
    const onModeChange = vi.fn();
    render(
      <AdvanceCancelChoice held={4000} mode="refund" onModeChange={onModeChange} fee="" onFeeChange={() => {}} />,
    );
    fireEvent.click(screen.getByLabelText(/Keep a cancellation fee/));
    expect(onModeChange).toHaveBeenCalledWith("keep");
  });
});
