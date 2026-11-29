import { ASSET_RULES, type BrandingAssetSlot } from "@/lib/branding/branding.constants";
import { ValidationError } from "@/shared/infrastructure/errors";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type CheckedImage = { contentType: string; byteSize: number };

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value);
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  return String.fromCharCode(...bytes.slice(from, to));
}

/** The type the bytes really are, whatever the file name or header claims. */
export function sniffImageType(bytes: Uint8Array): string | null {
  if (startsWith(bytes, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length > 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

/** Width and height of a PNG, read from its header. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (!startsWith(bytes, PNG_SIGNATURE) || bytes.length < 24) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Refuses anything that is not an allowed image for this slot, or too big. */
export function checkBrandingImage(slot: BrandingAssetSlot, bytes: Uint8Array): CheckedImage {
  const rule = ASSET_RULES[slot];

  if (bytes.length === 0) {
    throw new ValidationError({ message: "That file is empty." });
  }
  if (bytes.length > rule.maxBytes) {
    throw new ValidationError({
      message: `${rule.label} must be ${Math.round(rule.maxBytes / 1024)} KB or smaller.`,
    });
  }

  const type = sniffImageType(bytes);
  if (type === null || !rule.types.includes(type)) {
    throw new ValidationError({
      message: `${rule.label} must be ${rule.types
        .map((t) => t.replace("image/", "").toUpperCase())
        .join(", ")}.`,
    });
  }

  if (slot === "icon") {
    const size = pngSize(bytes);
    if (size === null || size.width !== size.height || size.width < 64) {
      throw new ValidationError({
        message: "The browser tab icon must be a square PNG, 64 px or larger.",
      });
    }
  }

  return { contentType: type, byteSize: bytes.length };
}
