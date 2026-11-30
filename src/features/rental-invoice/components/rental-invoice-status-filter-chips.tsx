"use client";

import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "../mappers";
import { RENTAL_INVOICE_STATUSES, type RentalInvoiceStatus } from "../types";

type StatusFilterValue = RentalInvoiceStatus | "all";

type RentalInvoiceStatusFilterChipsProps = {
  value: StatusFilterValue;
  onChange: (value: StatusFilterValue) => void;
  counts?: Partial<Record<StatusFilterValue, number>>;
  className?: string;
};

const filterOptions: Array<{ value: StatusFilterValue; label: string }> = [
  { value: "all", label: "All" },
  ...RENTAL_INVOICE_STATUSES.map((status) => ({
    value: status,
    label: STATUS_LABELS[status],
  })),
];

export function RentalInvoiceStatusFilterChips({
  value,
  onChange,
  counts,
  className,
}: RentalInvoiceStatusFilterChipsProps) {
  return (
    <div
      className={cn("flex flex-wrap gap-2", className)}
      role="group"
      aria-label="Filter by invoice status"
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
