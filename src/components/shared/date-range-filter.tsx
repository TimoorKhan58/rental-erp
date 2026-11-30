"use client";

import { useState } from "react";
import type { DateRange } from "react-day-picker";
import {
  addDays,
  endOfMonth,
  format,
  isSameYear,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns";
import { CalendarIcon, XIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { localDateInputValue } from "@/lib/utils/local-date";

/** Which quick choices make sense: past for payments, both for bookings. */
export type DateRangePresets = "past" | "future" | "both";

type Preset = { label: string; range: () => [Date, Date] };

function presetsFor(kind: DateRangePresets): Preset[] {
  const today = () => new Date();
  const past: Preset[] = [
    { label: "Today", range: () => [today(), today()] },
    { label: "Last 7 days", range: () => [subDays(today(), 6), today()] },
    { label: "Last 30 days", range: () => [subDays(today(), 29), today()] },
    { label: "This month", range: () => [startOfMonth(today()), endOfMonth(today())] },
    {
      label: "Last month",
      range: () => [startOfMonth(subMonths(today(), 1)), endOfMonth(subMonths(today(), 1))],
    },
  ];
  const future: Preset[] = [
    { label: "Today", range: () => [today(), today()] },
    { label: "Next 7 days", range: () => [today(), addDays(today(), 6)] },
    { label: "Next 30 days", range: () => [today(), addDays(today(), 29)] },
    { label: "This month", range: () => [startOfMonth(today()), endOfMonth(today())] },
  ];
  if (kind === "past") return past;
  if (kind === "future") return future;
  return [
    past[0],
    past[1],
    future[1],
    past[3],
    past[4],
  ];
}

/** "YYYY-MM-DD" to a local calendar day. */
function toDay(value?: string): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function describe(from?: Date, to?: Date): string | null {
  if (!from && !to) return null;
  const now = new Date();
  const short = (date: Date) => format(date, isSameYear(date, now) ? "d MMM" : "d MMM yyyy");
  if (from && to) {
    if (from.getTime() === to.getTime()) return short(from);
    return `${short(from)} – ${short(to)}`;
  }
  if (from) return `From ${short(from)}`;
  return `Until ${short(to!)}`;
}

type DateRangeFilterProps = {
  /** What the dates are, e.g. "Payment date". Shown when nothing is picked. */
  label: string;
  /** "YYYY-MM-DD" or undefined, the same values the old date boxes used. */
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
  presets?: DateRangePresets;
  className?: string;
};

/**
 * DateRangeFilter: one button that opens a calendar with quick choices
 * (UI revamp step 3). Replaces two bare "dd/mm/yyyy" boxes on every list.
 */
export function DateRangeFilter({
  label,
  from,
  to,
  onChange,
  presets = "past",
  className,
}: DateRangeFilterProps) {
  const [open, setOpen] = useState(false);
  const fromDay = toDay(from);
  const toDayValue = toDay(to);
  const summary = describe(fromDay, toDayValue);
  const [draft, setDraft] = useState<DateRange | undefined>(undefined);
  const selected = draft ?? (fromDay || toDayValue ? { from: fromDay, to: toDayValue } : undefined);

  const apply = (range: DateRange | undefined) => {
    onChange(
      range?.from ? localDateInputValue(range.from) : undefined,
      range?.to ? localDateInputValue(range.to) : range?.from ? localDateInputValue(range.from) : undefined,
    );
  };

  return (
    <div className={cn("relative flex w-full sm:w-auto", className)}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setDraft(undefined);
        }}
      >
        <PopoverTrigger
          className={cn(
            "inline-flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-auto sm:min-w-44",
            summary ? "pr-8 text-foreground" : "text-muted-foreground",
          )}
          aria-label={summary ? `${label}: ${summary}. Change dates` : `${label}: any date. Pick dates`}
        >
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{summary ?? `${label}: any`}</span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <div className="flex flex-col sm:flex-row">
            <div
              className="flex gap-1 overflow-x-auto border-b border-border p-2 sm:w-36 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0"
              role="group"
              aria-label="Quick choices"
            >
              {presetsFor(presets).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="shrink-0 rounded-md px-2 py-1.5 text-left text-sm whitespace-nowrap hover:bg-muted"
                  onClick={() => {
                    const [start, end] = preset.range();
                    apply({ from: start, to: end });
                    setOpen(false);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="p-1">
              <Calendar
                mode="range"
                numberOfMonths={1}
                selected={selected}
                defaultMonth={fromDay ?? toDayValue}
                onSelect={(range) => {
                  setDraft(range);
                  // Close once both ends are picked; a single click picks a start.
                  if (range?.from && range.to && range.from.getTime() !== range.to.getTime()) {
                    apply(range);
                    setOpen(false);
                    setDraft(undefined);
                  }
                }}
              />
              <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-2">
                <p className="text-xs text-muted-foreground">
                  {draft?.from && !draft.to ? "Now pick the last day" : "Pick the first and last day"}
                </p>
                {draft?.from ? (
                  <button
                    type="button"
                    className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted"
                    onClick={() => {
                      apply(draft);
                      setOpen(false);
                      setDraft(undefined);
                    }}
                  >
                    Use {format(draft.from, "d MMM")}
                    {draft.to && draft.to.getTime() !== draft.from.getTime()
                      ? ` – ${format(draft.to, "d MMM")}`
                      : ""}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      {summary ? (
        <button
          type="button"
          onClick={() => onChange(undefined, undefined)}
          className="absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Clear ${label.toLowerCase()}`}
        >
          <XIcon className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
