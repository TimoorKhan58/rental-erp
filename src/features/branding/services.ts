import { apiGet, apiPut } from "@/lib/api";
import type { BrandingAssetSlot, BrandingSettings } from "@/lib/branding/branding.constants";

export type BrandingResponse = BrandingSettings & { isConfigured: boolean };

export type StagedAsset = {
  id: string;
  slot: BrandingAssetSlot;
  contentType: string;
  byteSize: number;
};

export function getBranding(): Promise<BrandingResponse> {
  return apiGet<BrandingResponse>("/branding");
}

export function saveBranding(draft: BrandingSettings): Promise<BrandingResponse> {
  return apiPut<BrandingResponse>("/branding", draft);
}

/** Uploads a file to wait with the draft; nothing is published yet. */
export async function stageBrandingAsset(
  slot: BrandingAssetSlot,
  file: File,
): Promise<StagedAsset> {
  const form = new FormData();
  form.set("slot", slot);
  form.set("file", file);

  const response = await fetch("/api/branding/assets", {
    method: "POST",
    body: form,
    credentials: "same-origin",
  });
  const body = (await response.json().catch(() => null)) as {
    data?: StagedAsset;
    error?: { message?: string };
  } | null;

  if (!response.ok || !body?.data) {
    throw new Error(body?.error?.message ?? "That image could not be uploaded.");
  }
  return body.data;
}
