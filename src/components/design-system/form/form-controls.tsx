"use client";

import { useState } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { CalendarIcon, CheckIcon, ChevronsUpDownIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { FormField, type FormControlProps } from "@/components/forms";
import { AppButton } from "@/components/design-system/button";
import { SearchBox } from "@/components/shared/search-box";
import { parseCurrencyInput, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { calendarDayToIso, isoToCalendarDay } from "@/lib/utils/local-date";

/** Props for a plain input: its id plus the hint and error it should announce. */
function inputA11y(props: FormControlProps) {
  return {
    id: props.id,
    "aria-describedby": props["aria-describedby"],
    "aria-invalid": props["aria-invalid"],
  };
}

/**
 * Props for a button that opens a picker. Buttons are named by their text, so
 * they also point at the label: a screen reader says "Customer, Ali Traders".
 */
function triggerA11y({ id, labelId, ...rest }: FormControlProps) {
  return { id, "aria-labelledby": labelId ? `${labelId} ${id}` : undefined, ...rest };
}

type BaseFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
};

/** TextField — standard text input integrated with RHF. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  placeholder,
  type = "text",
}: BaseFieldProps<T> & { placeholder?: string; type?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <Input
          {...field}
          {...inputA11y(a11y)}
          type={type}
          placeholder={placeholder}
          disabled={disabled}
          value={field.value ?? ""}
        />
      )}
    />
  );
}

/** NumberField — numeric input with min/max support. */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  min,
  max,
  step,
}: BaseFieldProps<T> & { min?: number; max?: number; step?: number }) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <Input
          {...field}
          {...inputA11y(a11y)}
          type="number"
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          value={field.value ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            field.onChange(value === "" ? undefined : Number(value));
          }}
        />
      )}
    />
  );
}

/** Keeps a stepper value whole and inside min/max. */
export function clampStep(value: number, min?: number, max?: number): number {
  let next = Math.round(Number.isFinite(value) ? value : 0);
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  return next;
}

/**
 * StepperField: a count with big − and + buttons (UI redesign, phone
 * screens). 44px tap targets for warehouse staff counting on a phone; the
 * number can still be typed. `step` is how much one tap changes it.
 */
export function StepperField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  min,
  max,
  step = 1,
}: BaseFieldProps<T> & { min?: number; max?: number; step?: number }) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => {
        const current = typeof field.value === "number" ? field.value : 0;
        const set = (value: number) => field.onChange(clampStep(value, min, max));
        return (
          <div
            role="group"
            aria-label={label}
            className="flex h-11 w-full max-w-[12rem] items-stretch overflow-hidden rounded-lg border border-input bg-background"
          >
            <button
              type="button"
              aria-label={`One less ${label}`}
              disabled={disabled || (min !== undefined && current <= min)}
              onClick={() => set(current - step)}
              className="w-11 shrink-0 text-lg font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-40"
            >
              −
            </button>
            <input
              {...inputA11y(a11y)}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              type="number"
              inputMode="numeric"
              disabled={disabled}
              min={min}
              max={max}
              value={field.value ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                field.onChange(value === "" ? undefined : Number(value));
              }}
              className="min-w-0 flex-1 border-x border-input bg-transparent text-center text-base font-semibold tabular-nums outline-none focus-visible:bg-muted/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label={`One more ${label}`}
              disabled={disabled || (max !== undefined && current >= max)}
              onClick={() => set(current + step)}
              className="w-11 shrink-0 text-lg font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-40"
            >
              +
            </button>
          </div>
        );
      }}
    />
  );
}

/** CurrencyField — currency formatted numeric input. */
export function CurrencyField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: BaseFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <Input
          {...inputA11y(a11y)}
          inputMode="decimal"
          disabled={disabled}
          placeholder="0.00"
          value={field.value == null ? "" : formatCurrency(Number(field.value))}
          onChange={(event) => field.onChange(parseCurrencyInput(event.target.value))}
        />
      )}
    />
  );
}

/** TextAreaField — multiline text input. */
export function TextAreaField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  rows = 4,
  placeholder,
}: BaseFieldProps<T> & { rows?: number; placeholder?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <Textarea
          {...field}
          {...inputA11y(a11y)}
          rows={rows}
          placeholder={placeholder}
          disabled={disabled}
          value={field.value ?? ""}
        />
      )}
    />
  );
}

/** SelectField — single select dropdown. */
export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  options,
  placeholder = "Select an option",
}: BaseFieldProps<T> & {
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <Select
          value={field.value ?? ""}
          onValueChange={field.onChange}
          disabled={disabled}
        >
          <SelectTrigger {...triggerA11y(a11y)}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  );
}

/** ComboboxField — searchable single select. */
export function ComboboxField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  options,
  placeholder = "Select an option",
  searchPlaceholder = "Search...",
  emptyMessage = "No results found.",
}: BaseFieldProps<T> & {
  options: Array<{
    value: string;
    label: string;
    description?: string;
    keywords?: string;
  }>;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => {
        const selectedOption =
          options.find((option) => option.value === field.value) ?? null;

        const filteredOptions = options.filter((option) => {
          const query = search.trim().toLowerCase();
          if (!query) {
            return true;
          }

          const haystack =
            `${option.label} ${option.description ?? ""} ${option.keywords ?? ""}`.toLowerCase();
          return haystack.includes(query);
        });

        return (
          <Popover
            open={open}
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen);
              if (!nextOpen) {
                setSearch("");
              }
            }}
          >
            <PopoverTrigger
              render={
                <AppButton
                  {...triggerA11y(a11y)}
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  disabled={disabled}
                  className={cn(
                    "h-auto min-h-9 w-full justify-between py-1.5 font-normal",
                    selectedOption?.description && "items-start",
                  )}
                  rightIcon={<ChevronsUpDownIcon className="size-4 opacity-50" />}
                />
              }
            >
              {selectedOption ? (
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate">{selectedOption.label}</span>
                  {selectedOption.description ? (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {selectedOption.description}
                    </span>
                  ) : null}
                </span>
              ) : (
                <span className="truncate text-muted-foreground">{placeholder}</span>
              )}
            </PopoverTrigger>
            <PopoverContent className="w-[var(--anchor-width)] min-w-56 p-2" align="start">
              <SearchBox
                id={`${String(name)}-search`}
                value={search}
                onChange={setSearch}
                placeholder={searchPlaceholder}
                className="max-w-none"
              />
              <div className="max-h-56 overflow-y-auto pt-1" role="listbox">
                {filteredOptions.length === 0 ? (
                  <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                    {emptyMessage}
                  </p>
                ) : (
                  filteredOptions.map((option) => {
                    const selected = option.value === field.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={cn(
                          "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted",
                          selected && "bg-muted",
                        )}
                        onClick={() => {
                          field.onChange(option.value);
                          setOpen(false);
                          setSearch("");
                        }}
                      >
                        <CheckIcon
                          className={cn(
                            "mt-0.5 size-4 shrink-0",
                            selected ? "opacity-100" : "opacity-0",
                          )}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{option.label}</span>
                          {option.description ? (
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {option.description}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </PopoverContent>
          </Popover>
        );
      }}
    />
  );
}

/** MultiSelectField — checkbox list multi-select in a popover. */
export function MultiSelectField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  options,
}: BaseFieldProps<T> & {
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => {
        const selected: string[] = Array.isArray(field.value) ? field.value : [];

        return (
          <Popover>
            <PopoverTrigger
              render={
                <AppButton
                  {...triggerA11y(a11y)}
                  variant="outline"
                  className="w-full justify-start font-normal"
                  disabled={disabled}
                />
              }
            >
              {selected.length > 0 ? `${selected.length} selected` : "Select options"}
            </PopoverTrigger>
            <PopoverContent className="w-64 space-y-2" align="start">
              {options.map((option) => {
                const checked = selected.includes(option.value);

                return (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(isChecked) => {
                        const next = isChecked
                          ? [...selected, option.value]
                          : selected.filter((value) => value !== option.value);
                        field.onChange(next);
                      }}
                    />
                    {option.label}
                  </label>
                );
              })}
            </PopoverContent>
          </Popover>
        );
      }}
    />
  );
}

/** CheckboxField — boolean checkbox. */
export function CheckboxField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: BaseFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      description={description}
      className={className}
      render={(field) => (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
            disabled={disabled}
          />
          {label}
        </label>
      )}
    />
  );
}

/** SwitchField — boolean toggle switch. */
export function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: BaseFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      description={description}
      className={className}
      render={(field, a11y) => (
        <div className="flex items-center justify-between gap-3">
          {label ? <Label htmlFor={name}>{label}</Label> : null}
          <Switch
            {...inputA11y(a11y)}
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
            disabled={disabled}
          />
        </div>
      )}
    />
  );
}

/** RadioGroupField — single-choice radio group. */
export function RadioGroupField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  options,
}: BaseFieldProps<T> & {
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <RadioGroup
          aria-labelledby={a11y.labelId}
          aria-describedby={a11y["aria-describedby"]}
          value={field.value ?? ""}
          onValueChange={field.onChange}
          disabled={disabled}
          className="space-y-2"
        >
          {options.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={option.value} id={`${name}-${option.value}`} />
              {option.label}
            </label>
          ))}
        </RadioGroup>
      )}
    />
  );
}

/** PasswordField — password input with visibility toggle. */
export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: BaseFieldProps<T>) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => (
        <div className="relative">
          <Input
            {...field}
            {...inputA11y(a11y)}
            type={visible ? "text" : "password"}
            disabled={disabled}
            value={field.value ?? ""}
            className="pr-10"
          />
          <AppButton
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </AppButton>
        </div>
      )}
    />
  );
}

/** SearchField — standalone search input (non-RHF). */
export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <SearchBox
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={className}
      disabled={disabled}
    />
  );
}

/** DatePickerField — calendar popover date picker. */
export function DatePickerField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
  minDate,
}: BaseFieldProps<T> & {
  /** Earliest day that can be picked (a saved ISO date), e.g. an end date's start. */
  minDate?: string;
}) {
  const [open, setOpen] = useState(false);
  const earliest = minDate ? isoToCalendarDay(minDate) : undefined;

  return (
    <FormField
      control={control}
      name={name}
      controlId={name}
      label={label}
      description={description}
      className={className}
      render={(field, a11y) => {
        const dateValue = field.value ? isoToCalendarDay(String(field.value)) : undefined;

        return (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <AppButton
                  {...triggerA11y(a11y)}
                  variant="outline"
                  className={cn("w-full justify-start font-normal", !dateValue && "text-muted-foreground")}
                  disabled={disabled}
                />
              }
            >
              {/* One line: the icon used to sit above the date (QA UX 13). */}
              <span className="flex min-w-0 items-center gap-2">
                <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{dateValue ? format(dateValue, "d MMM yyyy") : "Pick a date"}</span>
              </span>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateValue}
                defaultMonth={dateValue ?? earliest}
                disabled={earliest ? { before: earliest } : undefined}
                onSelect={(date) => {
                  field.onChange(date ? calendarDayToIso(date) : undefined);
                  // Close once a day is picked (QA: the calendar stayed open).
                  if (date) setOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        );
      }}
    />
  );
}
