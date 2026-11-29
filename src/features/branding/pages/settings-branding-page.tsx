"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ApiClientError } from "@/lib/api";

import { AccessDeniedState, LoadingState, QueryErrorState } from "@/components/feedback";
import { AppButton } from "@/components/design-system/button";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { SettingsSubNav } from "@/features/settings/components";
import { useCompanySettings, useSettingsPermissions } from "@/features/settings/hooks";
import {
  THEME_PRESETS,
  type BrandingAssetSlot,
  type BrandingSettings,
  type LookSettings,
  type PrintoutSettings,
} from "@/lib/branding/branding.constants";
import { cn } from "@/lib/utils";

import { LookPanel } from "../components/look-panel";
import { PrintoutsPanel } from "../components/printouts-panel";
import { saveBranding } from "../services";
import { BRANDING_QUERY_KEY, useBranding } from "../use-branding";

type Tab = "look" | "printouts";

const TABS: { id: Tab; label: string }[] = [
  { id: "look", label: "Look & Feel" },
  { id: "printouts", label: "Printouts" },
];

function strip(settings: BrandingSettings): BrandingSettings {
  return { look: settings.look, printout: settings.printout, assets: settings.assets };
}

export function SettingsBrandingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { canReadSettings, canUpdateSettings, isLoading: permissionsLoading } = useSettingsPermissions();
  const { data: company } = useCompanySettings(canReadSettings);
  const { branding, isLoading } = useBranding();

  const saved = useMemo(() => strip(branding), [branding]);
  const [draft, setDraft] = useState<BrandingSettings | null>(null);
  const [tab, setTab] = useState<Tab>("look");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const current = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) {
      return undefined;
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (change: (value: BrandingSettings) => BrandingSettings) =>
    setDraft((previous) => change(previous ?? saved));

  const onLookChange = (patch: Partial<LookSettings>) =>
    update((value) => ({ ...value, look: { ...value.look, ...patch } }));
  const onPrintoutChange = (patch: Partial<PrintoutSettings>) =>
    update((value) => ({ ...value, printout: { ...value.printout, ...patch } }));
  const onAssetChange = (slot: BrandingAssetSlot, id: string | null) =>
    update((value) => ({ ...value, assets: { ...value.assets, [slot]: id } }));
  const onPresetApply = (key: (typeof THEME_PRESETS)[number]["key"]) => {
    const preset = THEME_PRESETS.find((item) => item.key === key);
    if (preset) {
      onLookChange({
        themePreset: preset.key,
        primaryColor: preset.primaryColor,
        sidebarColor: preset.sidebarColor,
        fontKey: preset.fontKey,
        cornerStyle: preset.cornerStyle,
      });
    }
  };

  const onSave = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const result = await saveBranding(draft);
      queryClient.setQueryData(BRANDING_QUERY_KEY, result);
      setDraft(null);
      toast.success("Branding saved");
      // Re-reads the server-built colours, fonts and icon for the whole app.
      router.refresh();
    } catch (error) {
      // The draft stays, so nothing typed or uploaded is lost.
      const reason =
        error instanceof ApiClientError && error.status !== undefined && error.status < 500 && error.status !== 404
          ? ` ${error.message}`
          : "";
      const message = `Not saved.${reason} Your changes are still here, so you can try again.`;
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (permissionsLoading || (canReadSettings && isLoading)) {
    return (
      <PageContainer>
        <LoadingState label="Loading branding..." />
      </PageContainer>
    );
  }

  if (!canReadSettings) {
    return (
      <PageContainer>
        <SettingsSubNav />
        <AccessDeniedState description="You do not have permission to view branding settings." />
      </PageContainer>
    );
  }

  if (!current) {
    return (
      <PageContainer>
        <QueryErrorState title="Failed to load branding" description="Please try again." onRetry={() => router.refresh()} />
      </PageContainer>
    );
  }

  const companyName = company?.businessName?.trim() || company?.companyName?.trim() || "";

  return (
    <PageContainer>
      <PageHeader
        title="Branding"
        description="Your colours, logo and printed letterhead."
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Settings", href: ROUTES.settings },
          { label: "Branding" },
        ]}
      />
      <SettingsSubNav />

      {!canUpdateSettings ? (
        <p role="status" className="mb-4 rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
          You can look at your branding, but only the owner can change it.
        </p>
      ) : null}

      <div role="tablist" aria-label="Branding sections" className="mb-5 flex gap-1 border-b border-border">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`branding-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`branding-panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === item.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`branding-panel-${tab}`}
        aria-labelledby={`branding-tab-${tab}`}
        className="pb-24"
      >
        {tab === "look" ? (
          <LookPanel
            draft={current}
            companyName={companyName}
            canEdit={canUpdateSettings}
            onLookChange={onLookChange}
            onAssetChange={onAssetChange}
            onPresetApply={onPresetApply}
          />
        ) : (
          <PrintoutsPanel
            draft={current}
            company={company ?? null}
            canEdit={canUpdateSettings}
            onPrintoutChange={onPrintoutChange}
          />
        )}
      </div>

      {canUpdateSettings ? (
        <div
          role="region"
          aria-label="Save branding"
          className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6"
        >
          <p
            role={saveError ? "alert" : "status"}
            className={cn("text-sm", saveError ? "text-destructive" : "text-muted-foreground")}
          >
            {saveError ?? (dirty ? "You have changes that are not saved yet." : "All changes are saved.")}
          </p>
          <div className="flex gap-2">
            <AppButton
              type="button"
              variant="outline"
              disabled={!dirty || saving}
              onClick={() => {
                setDraft(null);
                setSaveError(null);
              }}
            >
              Discard changes
            </AppButton>
            <AppButton type="button" disabled={!dirty} loading={saving} loadingLabel="Saving" onClick={() => void onSave()}>
              Save changes
            </AppButton>
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
}
