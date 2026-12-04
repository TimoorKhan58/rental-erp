"use client";

import { CheckIcon, SparklesIcon, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type StepState = "done" | "current" | "upcoming";

export type ProgressStepItem = {
  label: string;
  icon: LucideIcon;
  state: StepState;
};

type StepProgressProps = {
  steps: ProgressStepItem[];
  /** Short note under the step being worked on ("With the customer"). */
  caption?: string;
  /** The current step is overdue: it turns amber and says "Late". */
  late?: boolean;
  ariaLabel: string;
  className?: string;
};

/**
 * A row of steps with a badge and icon each, on one track that fills green
 * as a record moves (orders, purchases). The step being worked on glows;
 * when every step is done the last one gets an "All done" tag.
 */
export function StepProgress({ steps, caption, late = false, ariaLabel, className }: StepProgressProps) {
  const currentIndex = steps.findIndex((step) => step.state === "current");
  const allDone = steps.every((step) => step.state === "done");
  const reached = allDone ? steps.length - 1 : Math.max(0, currentIndex);
  const filled = steps.length > 1 ? reached / (steps.length - 1) : 1;
  const inset = `${50 / steps.length}%`;

  return (
    <div className={cn("relative", className)}>
      {/*
        One track behind the badges, from the first badge to the last. Its
        green part grows to the step being worked on; the next stretch shows
        a gentle moving shine while work is under way.
      */}
      <div
        aria-hidden="true"
        className="absolute top-5 h-1 rounded-full bg-border sm:top-6"
        style={{ left: inset, right: inset }}
      >
        <div
          className="h-full rounded-full bg-success transition-[width] duration-700 ease-out"
          style={{ width: `${filled * 100}%` }}
        />
        {!allDone && currentIndex >= 0 && currentIndex < steps.length - 1 ? (
          <div
            className="rc-progress-flow absolute inset-y-0 rounded-full"
            style={{ left: `${filled * 100}%`, width: `${100 / (steps.length - 1)}%` }}
          />
        ) : null}
      </div>

      <ol
        aria-label={ariaLabel}
        className="relative grid gap-1"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isLate = late && step.state === "current";
          const isLast = index === steps.length - 1;
          return (
            <li
              key={step.label}
              aria-current={step.state === "current" ? "step" : undefined}
              className="flex min-w-0 flex-col items-center gap-1.5 text-center"
            >
              <span aria-hidden="true" className="relative flex size-10 items-center justify-center sm:size-12">
                {step.state === "current" ? (
                  <span
                    className={cn(
                      "rc-progress-halo absolute inset-0 rounded-full",
                      isLate ? "bg-warning/30" : "bg-primary/25",
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full border-2 transition-colors sm:size-12",
                    step.state === "done" && "border-success bg-success text-success-foreground",
                    step.state === "current" &&
                      (isLate
                        ? "border-warning bg-warning-muted text-warning-foreground"
                        : "border-primary bg-background text-primary shadow-md shadow-primary/20"),
                    step.state === "upcoming" && "border-border bg-muted/40 text-muted-foreground",
                    allDone && isLast && "rc-progress-pop",
                  )}
                >
                  <Icon className="size-[18px] sm:size-5" strokeWidth={2.2} />
                  {step.state === "done" ? (
                    <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-background ring-2 ring-success sm:size-[18px]">
                      <CheckIcon className="size-2.5 text-success sm:size-3" strokeWidth={3.5} />
                    </span>
                  ) : null}
                </span>
                {allDone && isLast ? (
                  <SparklesIcon className="rc-progress-sparkle absolute -top-1.5 -right-2 size-4 text-warning" />
                ) : null}
              </span>
              <span
                className={cn(
                  "w-full truncate text-xs sm:text-sm",
                  step.state === "current" ? "font-semibold text-foreground" : "font-medium",
                  step.state === "done" && "text-foreground",
                  step.state === "upcoming" && "text-muted-foreground",
                )}
              >
                {step.label}
                {step.state === "done" ? <span className="sr-only"> (done)</span> : null}
                {step.state === "current" ? <span className="sr-only"> (in progress)</span> : null}
              </span>
              {step.state === "current" && (caption || isLate) ? (
                <span
                  className={cn(
                    "hidden max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-block",
                    isLate ? "bg-warning-muted text-warning-foreground" : "bg-primary/10 text-primary",
                  )}
                >
                  {isLate ? "Late" : caption}
                </span>
              ) : null}
              {allDone && isLast ? (
                <span className="hidden rounded-full bg-success-muted px-2 py-0.5 text-[11px] font-medium text-success sm:inline-block">
                  All done
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
