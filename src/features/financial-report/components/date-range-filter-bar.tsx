"use client";

import { DateFilter, DateRangeFilter } from "@/components/shared";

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
        <DateFilter
          label="As of"
          value={asOfDate}
          onChange={(value) => onAsOfDateChange?.(value)}
          emptyText="today"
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
