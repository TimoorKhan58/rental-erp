"use client";

import { SectionCard } from "@/components/design-system/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RentalInvoiceBillView } from "@/features/rental-invoice/components/rental-invoice-print-bill";
import {
  ALIGNMENT_LABELS,
  ALIGNMENTS,
  assetUrl,
  LETTERHEAD_PRESET_LABELS,
  LETTERHEAD_PRESET_VALUES,
  LETTERHEAD_PRESETS,
  RULE_LABELS,
  RULE_STYLES,
  SIZE_LABELS,
  SIZES,
  type BrandingSettings,
  type PrintoutSettings,
} from "@/lib/branding/branding.constants";
import { resolveLetterheadCompany, type LetterheadCompanyInput } from "@/lib/branding/letterhead";

import { SAMPLE_CUSTOMER, SAMPLE_INVOICE } from "../sample-invoice";
import { ChoiceGroup } from "./controls";

type PrintoutsPanelProps = {
  draft: BrandingSettings;
  company: (NonNullable<LetterheadCompanyInput> & { bankDetails?: string | null }) | null;
  canEdit: boolean;
  onPrintoutChange: (patch: Partial<PrintoutSettings>) => void;
};

function ToggleRow({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

export function PrintoutsPanel({ draft, company, canEdit, onPrintoutChange }: PrintoutsPanelProps) {
  const { printout, look, assets } = draft;
  const letterheadCompany = resolveLetterheadCompany(company);
  const logoUrl = assetUrl(assets.logoLight) ?? (letterheadCompany.legacyLogoUrl || null);
  // Any manual change makes the letterhead "custom" only in spirit; the preset
  // buttons simply stop looking selected once values differ.
  const presetSelected = LETTERHEAD_PRESETS.find((key) => {
    const values = LETTERHEAD_PRESET_VALUES[key];
    return (
      values.showLogo === printout.showLogo &&
      values.logoAlign === printout.logoAlign &&
      values.logoSize === printout.logoSize &&
      values.nameSize === printout.nameSize &&
      values.ruleStyle === printout.ruleStyle
    );
  });
  const stationery = printout.stationeryMode;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <div className="space-y-6">
        <SectionCard
          title="Printing on your own stationery"
          description="Turn this on if your paper already has your letterhead printed on it."
        >
          <ToggleRow
            id="printout-stationery"
            label="Use preprinted stationery"
            hint="RentCore leaves the top of the page empty instead of printing a letterhead."
            checked={stationery}
            disabled={!canEdit}
            onChange={(value) => onPrintoutChange({ stationeryMode: value })}
          />
          {stationery ? (
            <div className="mt-4 space-y-1">
              <label htmlFor="printout-top-space" className="text-sm font-medium">
                Empty space at the top (mm)
              </label>
              <Input
                id="printout-top-space"
                type="number"
                min={20}
                max={80}
                disabled={!canEdit}
                value={printout.stationeryTopMm}
                onChange={(event) =>
                  onPrintoutChange({
                    stationeryTopMm: Math.min(80, Math.max(20, Math.round(Number(event.target.value) || 40))),
                  })
                }
                className="w-28"
              />
              <p className="text-xs text-muted-foreground">
                Your tax number is still printed below, even though the letterhead is not.
              </p>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="Letterhead" description="The top of every printed bill and document.">
          <fieldset disabled={stationery} className="space-y-5 disabled:opacity-50">
            <div className="space-y-2">
              <p className="text-sm font-medium">Style</p>
              <ChoiceGroup
                label="Letterhead style"
                value={presetSelected ?? ("custom" as never)}
                disabled={!canEdit || stationery}
                options={LETTERHEAD_PRESETS.map((value) => ({
                  value,
                  label: LETTERHEAD_PRESET_LABELS[value],
                }))}
                onChange={(value) =>
                  onPrintoutChange({ letterheadPreset: value, ...LETTERHEAD_PRESET_VALUES[value] })
                }
              />
              <p className="text-xs text-muted-foreground">
                A style sets the choices below. You can still change each one.
              </p>
            </div>
            <ToggleRow
              id="printout-show-logo"
              label="Show logo"
              checked={printout.showLogo}
              disabled={!canEdit || stationery}
              onChange={(value) => onPrintoutChange({ showLogo: value })}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium">Logo position</p>
              <ChoiceGroup
                label="Logo position"
                value={printout.logoAlign}
                disabled={!canEdit || stationery}
                options={ALIGNMENTS.map((value) => ({ value, label: ALIGNMENT_LABELS[value] }))}
                onChange={(value) => onPrintoutChange({ logoAlign: value })}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-sm font-medium">Logo size</p>
                <ChoiceGroup
                  label="Logo size"
                  value={printout.logoSize}
                  disabled={!canEdit || stationery}
                  options={SIZES.map((value) => ({ value, label: SIZE_LABELS[value] }))}
                  onChange={(value) => onPrintoutChange({ logoSize: value })}
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Company name size</p>
                <ChoiceGroup
                  label="Company name size"
                  value={printout.nameSize}
                  disabled={!canEdit || stationery}
                  options={SIZES.map((value) => ({ value, label: SIZE_LABELS[value] }))}
                  onChange={(value) => onPrintoutChange({ nameSize: value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Lines under the header</p>
              <ChoiceGroup
                label="Header lines"
                value={printout.ruleStyle}
                disabled={!canEdit || stationery}
                options={RULE_STYLES.map((value) => ({ value, label: RULE_LABELS[value] }))}
                onChange={(value) => onPrintoutChange({ ruleStyle: value })}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="printout-tagline" className="text-sm font-medium">
                Line below the company name
              </label>
              <Input
                id="printout-tagline"
                maxLength={120}
                disabled={!canEdit || stationery}
                placeholder="For example: Tents, chairs and catering equipment"
                value={printout.tagline}
                onChange={(event) => onPrintoutChange({ tagline: event.target.value })}
              />
            </div>
            <div className="space-y-4">
              <ToggleRow
                id="printout-show-address"
                label="Show business address"
                checked={printout.showAddress}
                disabled={!canEdit || stationery}
                onChange={(value) => onPrintoutChange({ showAddress: value })}
              />
              <ToggleRow
                id="printout-show-contact"
                label="Show phone and email"
                checked={printout.showContact}
                disabled={!canEdit || stationery}
                onChange={(value) => onPrintoutChange({ showContact: value })}
              />
              <ToggleRow
                id="printout-show-tax"
                label="Show tax or registration number"
                hint="If hidden, the number is still printed in a small line below, because tax bills need it."
                checked={printout.showTaxId}
                disabled={!canEdit || stationery}
                onChange={(value) => onPrintoutChange({ showTaxId: value })}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Colours on paper</p>
              <ChoiceGroup
                label="Colours on paper"
                value={printout.inkMode}
                disabled={!canEdit || stationery}
                options={[
                  { value: "branded", label: "Use my main colour" },
                  { value: "black", label: "Black only" },
                ]}
                onChange={(value) => onPrintoutChange({ inkMode: value })}
              />
              <p className="text-xs text-muted-foreground">
                A very light colour is darkened automatically so it can be read on white paper.
              </p>
            </div>
          </fieldset>
        </SectionCard>

        <SectionCard title="Footer" description="Printed at the bottom of every page.">
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="printout-footer" className="text-sm font-medium">
                Footer text
              </label>
              <textarea
                id="printout-footer"
                rows={3}
                maxLength={300}
                disabled={!canEdit}
                placeholder="For example: Thank you for choosing us. Goods remain our property until paid in full."
                value={printout.footerText}
                onChange={(event) => onPrintoutChange({ footerText: event.target.value })}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              />
              <p className="text-xs text-muted-foreground">{printout.footerText.length}/300</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Footer position</p>
              <ChoiceGroup
                label="Footer position"
                value={printout.footerAlign}
                disabled={!canEdit}
                options={ALIGNMENTS.map((value) => ({ value, label: ALIGNMENT_LABELS[value] }))}
                onChange={(value) => onPrintoutChange({ footerAlign: value })}
              />
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="xl:sticky xl:top-4 xl:self-start">
        <SectionCard
          title="Live preview"
          description="A sample bill with made-up customer and amounts. It uses your real company details."
        >
          <div
            data-testid="printout-preview"
            className="overflow-hidden rounded-md border border-border bg-muted/40 p-3"
          >
            <div className="origin-top-left bg-white p-5 shadow-soft">
              <RentalInvoiceBillView
                documentId="printout-sample-bill"
                invoice={SAMPLE_INVOICE}
                customer={SAMPLE_CUSTOMER}
                orderNumber="RO-SAMPLE-0001"
                printout={printout}
                primaryColor={look.primaryColor}
                company={letterheadCompany}
                logoUrl={logoUrl}
                bankDetails={company?.bankDetails}
              />
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
