"use client";

import { useRef, useState } from "react";
import { ImageUpIcon, Trash2Icon, UndoIcon } from "lucide-react";

import { AppButton } from "@/components/design-system/button";
import { Input } from "@/components/ui/input";
import {
  ASSET_RULES,
  assetUrl,
  type BrandingAssetSlot,
} from "@/lib/branding/branding.constants";
import { describeColorReadability } from "@/lib/branding/branding-theme";
import { isHexColor } from "@/lib/branding/colors";
import { cn } from "@/lib/utils";

import { stageBrandingAsset } from "../services";

/** A row of choices where exactly one is picked. */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            title={option.hint}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Swatches, a colour picker, a typed hex value and a reset to the default. */
export function ColorField({
  label,
  value,
  fallback,
  swatches,
  onChange,
  disabled,
  idPrefix,
}: {
  label: string;
  /** null means "the RentCore default". */
  value: string | null;
  fallback: string;
  swatches: readonly string[];
  onChange: (value: string | null) => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const shown = value ?? fallback;
  const [typed, setTyped] = useState<string | null>(null);
  const typedValue = typed ?? shown;
  const invalid = typed !== null && !isHexColor(typed);
  const readability = describeColorReadability(shown);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((swatch) => (
          <button
            key={swatch}
            type="button"
            disabled={disabled}
            aria-label={`${label}: ${swatch}`}
            aria-pressed={shown.toLowerCase() === swatch}
            onClick={() => {
              setTyped(null);
              onChange(swatch);
            }}
            className={cn(
              "size-8 rounded-full border-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50",
              shown.toLowerCase() === swatch ? "border-foreground" : "border-border",
            )}
            style={{ backgroundColor: swatch }}
          />
        ))}
        <input
          type="color"
          aria-label={`${label} colour picker`}
          disabled={disabled}
          value={shown}
          onChange={(event) => {
            setTyped(null);
            onChange(event.target.value.toLowerCase());
          }}
          className="size-8 cursor-pointer rounded-md border border-border bg-transparent p-0 disabled:opacity-50"
        />
        <Input
          id={`${idPrefix}-hex`}
          aria-label={`${label} hex value`}
          aria-invalid={invalid}
          disabled={disabled}
          value={typedValue}
          maxLength={7}
          onChange={(event) => {
            const next = event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`;
            setTyped(next);
            if (isHexColor(next)) {
              onChange(next.toLowerCase());
              setTyped(null);
            }
          }}
          onBlur={() => setTyped(null)}
          className="h-8 w-28 font-mono text-sm uppercase"
        />
        <AppButton
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled || value === null}
          leftIcon={<UndoIcon className="size-3.5" aria-hidden="true" />}
          onClick={() => {
            setTyped(null);
            onChange(null);
          }}
        >
          Use RentCore default
        </AppButton>
      </div>
      {invalid ? (
        <p role="alert" className="text-xs text-destructive">
          Type a colour like #1b3a4b.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Button text will be {readability.buttonText === "#ffffff" ? "white" : "dark"} (
          {readability.buttonTextContrast.toFixed(1)}:1 contrast).
          {readability.onWhite < 3
            ? " This colour is very light, so it may be hard to see on a white page."
            : ""}
        </p>
      )}
    </div>
  );
}

/** One image slot: preview, upload (staged), replace and remove. */
export function AssetField({
  slot,
  assetId,
  fallbackLabel,
  previewBackground,
  disabled,
  onChange,
}: {
  slot: BrandingAssetSlot;
  assetId: string | null;
  fallbackLabel: string;
  previewBackground: "light" | "dark";
  disabled?: boolean;
  onChange: (assetId: string | null) => void;
}) {
  const rule = ASSET_RULES[slot];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = assetUrl(assetId);

  const upload = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const staged = await stageBrandingAsset(slot, file);
      onChange(staged.id);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "That image could not be uploaded.");
    } finally {
      setBusy(false);
      if (input.current) {
        input.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{rule.label}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div
          className={cn(
            "flex h-16 min-w-24 items-center justify-center rounded-md border border-border px-3",
            previewBackground === "dark" ? "bg-[#161e28]" : "bg-white",
          )}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- previewing an uploaded file
            <img src={url} alt={`${rule.label} preview`} className="max-h-12 max-w-40 object-contain" />
          ) : (
            <span
              className={cn(
                "text-xs",
                previewBackground === "dark" ? "text-slate-300" : "text-slate-500",
              )}
            >
              {fallbackLabel}
            </span>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={rule.types.join(",")}
          aria-label={`Upload ${rule.label}`}
          className="sr-only"
          disabled={disabled}
          onChange={(event) => void upload(event.target.files?.[0])}
        />
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          loading={busy}
          loadingLabel="Uploading"
          leftIcon={<ImageUpIcon className="size-4" aria-hidden="true" />}
          onClick={() => input.current?.click()}
        >
          {assetId ? "Replace" : "Upload"}
        </AppButton>
        {assetId ? (
          <AppButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            leftIcon={<Trash2Icon className="size-4" aria-hidden="true" />}
            onClick={() => {
              setError(null);
              onChange(null);
            }}
          >
            Remove
          </AppButton>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{rule.help}</p>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
