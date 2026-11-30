"use client";

import { useState } from "react";
import { format, isSameYear } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { localDateInputValue } from "@/lib/utils/local-date";

/** "YYYY-MM-DD" to a local calendar day. */
function toDay(value?: string): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

type DateFilterProps = {
  /** What the date is, e.g. "As of". */
  label: string;
  /** "YYYY-MM-DD", the same value a date box used. */
  value?: string;
  onChange: (value?: string) => void;
  /** Words shown when no date is picked, e.g. "today". */
  emptyText?: string;
  className?: string;
};

/**
 * DateFilter: one button that opens a calendar for a single day (UI revamp
 * step 7), with a Today shortcut. The partner of DateRangeFilter; it
 * replaces the bare dd/mm/yyyy box on reports and the booking calendar.
 */
export function DateFilter({ label, value, onChange, emptyText = "pick a day", className }: DateFilterProps) {
  const [open, setOpen] = useState(false);
  const day = toDay(value);
  const shown = day ? format(day, isSameYear(day, new Date()) ? "d MMM" : "d MMM yyyy") : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-auto sm:min-w-40",
          className,
        )}
        aria-label={`${label}: ${shown ?? emptyText}. Change date`}
      >
        <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate">
          <span className="text-muted-foreground">{label}:</span> {shown ?? emptyText}
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-1">
        <Calendar
          mode="single"
          selected={day}
          defaultMonth={day}
          onSelect={(picked) => {
            onChange(picked ? localDateInputValue(picked) : undefined);
            setOpen(false);
          }}
        />
        <div className="flex justify-end border-t border-border px-2 py-2">
          <button
            type="button"
            className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted"
            onClick={() => {
              onChange(localDateInputValue());
              setOpen(false);
            }}
          >
            Today
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
