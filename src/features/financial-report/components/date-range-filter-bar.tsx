"use client";

import { DateRangeFilter } from "@/components/shared";
import { Input } from "@/components/ui/input";

type DateRangeFilterBarProps = {
  dateFrom?: string;
  dateTo?: string;
  onChange: (from?: string, to?: string) => void;
  asOfDate?: string;
  onAsOfDateChange?: (value?: string) => void;
  mode?: "range" | "asOf";
  fieldHint?: string;
};

export function DateRangeFilterBar({
  dateFrom,
  dateTo,
  onChange,
  asOfDate,
  onAsOfDateChange,
  mode = "range",
  fieldHint,
}: DateRangeFilterBarProps) {
  if (mode === "asOf") {
    return (
      <div className="flex flex-col gap-1">
        <Input
          type="date"
          value={asOfDate ?? ""}
          onChange={(event) => onAsOfDateChange?.(event.target.value || undefined)}
          className="w-full sm:w-44"
          aria-label={fieldHint ? `As of date (${fieldHint})` : "As of date"}
        />
        {fieldHint ? (
          <p className="text-xs text-muted-foreground">{fieldHint}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <DateRangeFilter label="Dates" from={dateFrom} to={dateTo} onChange={onChange} />
      {fieldHint ? (
        <p className="text-xs text-muted-foreground">{fieldHint}</p>
      ) : null}
    </div>
  );
}
