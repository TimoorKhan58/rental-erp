"use client";

import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type ListSummaryTone = "default" | "success" | "warning" | "danger";

export type ListSummaryItem = {
  id: string;
  label: string;
  value: ReactNode;
  /** One short line explaining the number. Hidden on phones to save space. */
  hint?: string;
  /** Draws a small coloured dot when a number needs attention. */
  tone?: ListSummaryTone;
};

const toneDot: Record<ListSummaryTone, string | null> = {
  default: null,
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
};

const columnClasses: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-3 lg:grid-cols-5",
  6: "sm:grid-cols-3 lg:grid-cols-6",
};

type ListSummaryProps = {
  items: ListSummaryItem[];
  /** Read out by screen readers, e.g. "Orders summary". */
  label: string;
  isLoading?: boolean;
  /** How many placeholders to show while loading. */
  loadingCount?: number;
  className?: string;
};

/**
 * ListSummary: the few numbers that sit above a list, in one slim strip
 * (UI revamp step 3). It replaces a row of tall cards that pushed the list
 * itself below the fold, and on phones filled the whole first screen.
 * Two columns on phones, one row from tablet up.
 */
export function ListSummary({
  items,
  label,
  isLoading = false,
  loadingCount = 4,
  className,
}: ListSummaryProps) {
  const count = isLoading ? loadingCount : items.length;
  if (!isLoading && count === 0) return null;

  return (
    <section
      aria-label={label}
      aria-busy={isLoading || undefined}
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border",
        // A lone last cell on phones takes the full row instead of leaving a gap.
        "[&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1",
        columnClasses[Math.min(count, 6)],
        className,
      )}
    >
      {isLoading
        ? Array.from({ length: loadingCount }).map((_, index) => (
            <div key={index} className="space-y-2 bg-card px-4 py-3">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-6 w-16" />
            </div>
          ))
        : items.map((item) => {
            const dot = toneDot[item.tone ?? "default"];
            return (
              <dl key={item.id} className="min-w-0 bg-card px-4 py-3">
                <dt className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                  {dot ? (
                    <span className={cn("size-1.5 shrink-0 rounded-full", dot)} aria-hidden="true" />
                  ) : null}
                  {item.label}
                </dt>
                <dd className="mt-0.5 truncate font-heading text-xl font-semibold tracking-tight tabular-nums text-foreground">
                  {item.value}
                </dd>
                {item.hint ? (
                  <dd className="mt-0.5 hidden text-xs text-muted-foreground sm:line-clamp-2">
                    {item.hint}
                  </dd>
                ) : null}
              </dl>
            );
          })}
    </section>
  );
}
