"use client";

import Link from "next/link";
import { useState } from "react";

import { SectionCard } from "@/components/design-system/card";
import { ROUTES } from "@/config/routes";
import {
  APPEARANCE_LABELS,
  APPEARANCES,
  CORNER_LABELS,
  CORNER_STYLES,
  DEFAULT_PRIMARY,
  DEFAULT_SIDEBAR,
  FONT_KEYS,
  FONTS,
  SIDEBAR_SWATCHES,
  SIZE_LABELS,
  SIZES,
  SWATCHES,
  THEME_PRESETS,
  type BrandingSettings,
  type LookSettings,
} from "@/lib/branding/branding.constants";
import type { ThemeMode } from "@/lib/branding/branding-theme";
import { cn } from "@/lib/utils";

import { BrandPreview } from "./brand-preview";
import { AssetField, ChoiceGroup, ColorField } from "./controls";

type LookPanelProps = {
  draft: BrandingSettings;
  companyName: string;
  canEdit: boolean;
  onLookChange: (patch: Partial<LookSettings>) => void;
  onAssetChange: (slot: "logoLight" | "logoDark" | "icon", id: string | null) => void;
  onPresetApply: (key: (typeof THEME_PRESETS)[number]["key"]) => void;
};

export function LookPanel({
  draft,
  companyName,
  canEdit,
  onLookChange,
  onAssetChange,
  onPresetApply,
}: LookPanelProps) {
  const [previewMode, setPreviewMode] = useState<ThemeMode>("light");
  const { look, assets } = draft;
  const edit = (patch: Partial<LookSettings>) => onLookChange({ themePreset: "custom", ...patch });

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <div className="space-y-6">
        <SectionCard
          title="Company"
          description="Your company name comes from your company settings."
        >
          <p className="text-sm">
            <span className="font-medium">{companyName || "No company name yet"}</span>{" "}
            <Link
              href={ROUTES.settingsCompany}
              className="text-primary underline-offset-4 hover:underline"
            >
              Edit company name
            </Link>
          </p>
        </SectionCard>

        <SectionCard
          title="Theme presets"
          description="Pick a starting point. Every choice below stays editable."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEME_PRESETS.map((preset) => {
              const selected = look.themePreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  disabled={!canEdit}
                  aria-pressed={selected}
                  onClick={() => onPresetApply(preset.key)}
                  className={cn(
                    "rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                    selected ? "border-primary bg-secondary" : "border-border bg-card hover:bg-secondary",
                  )}
                >
                  <span className="mb-2 flex gap-1.5" aria-hidden="true">
                    <span
                      className="size-5 rounded-full border border-border"
                      style={{ backgroundColor: preset.primaryColor ?? DEFAULT_PRIMARY }}
                    />
                    <span
                      className="size-5 rounded-full border border-border"
                      style={{ backgroundColor: preset.sidebarColor ?? DEFAULT_SIDEBAR }}
                    />
                  </span>
                  <span className="block text-sm font-medium">{preset.label}</span>
                  <span className="block text-xs text-muted-foreground">{preset.description}</span>
                </button>
              );
            })}
          </div>
          {look.themePreset === "custom" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              You changed a preset, so this is now a custom look.
            </p>
          ) : null}
        </SectionCard>

        <SectionCard
          title="Logos and icon"
          description="Shown in the sidebar, on printed bills and in the browser tab."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <AssetField
              slot="logoLight"
              assetId={assets.logoLight}
              fallbackLabel="RentCore logo"
              previewBackground="light"
              disabled={!canEdit}
              onChange={(id) => onAssetChange("logoLight", id)}
            />
            <AssetField
              slot="logoDark"
              assetId={assets.logoDark}
              fallbackLabel={assets.logoLight ? "Uses main logo" : "RentCore logo"}
              previewBackground="dark"
              disabled={!canEdit}
              onChange={(id) => onAssetChange("logoDark", id)}
            />
            <AssetField
              slot="icon"
              assetId={assets.icon}
              fallbackLabel={assets.logoLight ? "Uses main logo" : "RentCore icon"}
              previewBackground="light"
              disabled={!canEdit}
              onChange={(id) => onAssetChange("icon", id)}
            />
          </div>
        </SectionCard>

        <SectionCard title="Colours">
          <div className="space-y-6">
            <ColorField
              idPrefix="primary"
              label="Main colour (buttons, links, highlights)"
              value={look.primaryColor}
              fallback={DEFAULT_PRIMARY}
              swatches={SWATCHES}
              disabled={!canEdit}
              onChange={(value) => edit({ primaryColor: value })}
            />
            <ColorField
              idPrefix="sidebar"
              label="Sidebar colour"
              value={look.sidebarColor}
              fallback={DEFAULT_SIDEBAR}
              swatches={SIDEBAR_SWATCHES}
              disabled={!canEdit}
              onChange={(value) => edit({ sidebarColor: value })}
            />
          </div>
        </SectionCard>

        <SectionCard title="Type, corners and size">
          <div className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="branding-font" className="text-sm font-medium">
                Font
              </label>
              <select
                id="branding-font"
                disabled={!canEdit}
                value={look.fontKey}
                onChange={(event) => edit({ fontKey: event.target.value as LookSettings["fontKey"] })}
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:max-w-xs"
              >
                {FONT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {FONTS[key].label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">{FONTS[look.fontKey].note}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Corners</p>
              <ChoiceGroup
                label="Corner style"
                value={look.cornerStyle}
                disabled={!canEdit}
                options={CORNER_STYLES.map((value) => ({ value, label: CORNER_LABELS[value] }))}
                onChange={(value) => edit({ cornerStyle: value })}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Sidebar logo size</p>
              <ChoiceGroup
                label="Sidebar logo size"
                value={look.sidebarLogoSize}
                disabled={!canEdit}
                options={SIZES.map((value) => ({ value, label: SIZE_LABELS[value] }))}
                onChange={(value) => edit({ sidebarLogoSize: value })}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Appearance"
          description="What people see the first time they sign in. Anyone can still pick their own in their preferences."
        >
          <ChoiceGroup
            label="Company default appearance"
            value={look.defaultAppearance}
            disabled={!canEdit}
            options={APPEARANCES.map((value) => ({ value, label: APPEARANCE_LABELS[value] }))}
            onChange={(value) => onLookChange({ defaultAppearance: value })}
          />
        </SectionCard>
      </div>

      <div className="xl:sticky xl:top-4 xl:self-start">
        <SectionCard
          title="Live preview"
          description="Shows your changes before you save. The live app does not change until you save."
          actions={
            <ChoiceGroup
              label="Preview mode"
              value={previewMode}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={setPreviewMode}
            />
          }
        >
          <BrandPreview look={look} assets={assets} companyName={companyName || "Your company"} mode={previewMode} />
        </SectionCard>
      </div>
    </div>
  );
}
