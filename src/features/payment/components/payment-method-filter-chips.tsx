"use client";

import { cn } from "@/lib/utils";
import { METHOD_LABELS } from "../mappers";
import { PAYMENT_METHODS, type PaymentMethod } from "../types";

type MethodFilterValue = PaymentMethod | "all";

type PaymentMethodFilterChipsProps = {
  value: MethodFilterValue;
  onChange: (value: MethodFilterValue) => void;
  counts?: Partial<Record<MethodFilterValue, number>>;
  className?: string;
};

const filterOptions: Array<{ value: MethodFilterValue; label: string }> = [
  { value: "all", label: "All methods" },
  ...PAYMENT_METHODS.map((method) => ({
    value: method,
    label: METHOD_LABELS[method],
  })),
];

export function PaymentMethodFilterChips({
  value,
  onChange,
  counts,
  className,
}: PaymentMethodFilterChipsProps) {
  return (
    <div
      className={cn("flex flex-wrap gap-2", className)}
      role="group"
      aria-label="Filter by payment method"
    >
      {filterOptions.map((option) => {
        const isActive = value === option.value;
        const count = counts?.[option.value];

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={isActive}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              isActive
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {option.label}
            {count !== undefined ? (
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                  isActive ? "bg-primary-foreground text-primary" : "bg-muted text-foreground",
                )}
              >
                {count.toLocaleString()}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
