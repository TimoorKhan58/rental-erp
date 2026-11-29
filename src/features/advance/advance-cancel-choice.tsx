"use client";

import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

export type AdvanceCancelMode = "refund" | "keep";

type AdvanceCancelChoiceProps = {
  held: number;
  mode: AdvanceCancelMode;
  onModeChange: (mode: AdvanceCancelMode) => void;
  /** What the business keeps as a fee, as typed. */
  fee: string;
  onFeeChange: (fee: string) => void;
};

/** The fee in numbers, never more than what is held and never negative. */
export function parseCancellationFee(mode: AdvanceCancelMode, fee: string, held: number): number {
  if (mode === "refund") {
    return 0;
  }
  const value = Number(fee);
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(Math.round(value * 100) / 100, held);
}

export function isCancellationFeeValid(mode: AdvanceCancelMode, fee: string, held: number): boolean {
  if (mode === "refund") {
    return true;
  }
  const value = Number(fee);
  return fee.trim() !== "" && Number.isFinite(value) && value > 0 && value <= held;
}

/** Asks what happens to the advance when an order is cancelled. */
export function AdvanceCancelChoice({
  held,
  mode,
  onModeChange,
  fee,
  onFeeChange,
}: AdvanceCancelChoiceProps) {
  const keep = parseCancellationFee(mode, fee, held);

  return (
    <div className="space-y-3 rounded-md border bg-muted/20 p-3 text-sm">
      <p>
        The customer paid an advance of{" "}
        <span className="font-semibold tabular-nums">{formatCurrency(held)}</span>. What should
        happen to it?
      </p>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="radio"
          name="advance-cancel-mode"
          className="mt-1"
          checked={mode === "refund"}
          onChange={() => onModeChange("refund")}
        />
        <span>
          <span className="font-medium">Refund all of it</span>
          <span className="block text-xs text-muted-foreground">
            Pay {formatCurrency(held)} back to the customer.
          </span>
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="radio"
          name="advance-cancel-mode"
          className="mt-1"
          checked={mode === "keep"}
          onChange={() => onModeChange("keep")}
        />
        <span className="flex-1">
          <span className="font-medium">Keep a cancellation fee</span>
          <span className="block text-xs text-muted-foreground">
            Keep part as income and pay the rest back.
          </span>
        </span>
      </label>
      {mode === "keep" ? (
        <div className="space-y-1 pl-6">
          <label className="text-xs font-medium" htmlFor="cancellation-fee">
            Fee to keep
          </label>
          <Input
            id="cancellation-fee"
            type="number"
            min={0}
            max={held}
            step="0.01"
            inputMode="decimal"
            value={fee}
            onChange={(event) => onFeeChange(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            You keep {formatCurrency(keep)} and pay back {formatCurrency(Math.max(held - keep, 0))}.
          </p>
        </div>
      ) : null}
    </div>
  );
}
