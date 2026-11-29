import { describe, expect, it } from "vitest";

import { checkBrandingImage, sniffImageType } from "./image-check";

function png(width: number, height: number, extra = 0): Uint8Array {
  const bytes = new Uint8Array(33 + extra);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

describe("branding image check", () => {
  it("recognises images by their bytes, not their name", () => {
    expect(sniffImageType(png(10, 10))).toBe("image/png");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)></svg>"))).toBeNull();
  });

  it("refuses scripts and svg pretending to be a logo", () => {
    expect(() => checkBrandingImage("logoLight", new TextEncoder().encode("<svg></svg>"))).toThrow();
    expect(() => checkBrandingImage("logoLight", new TextEncoder().encode("<script>x</script>"))).toThrow();
  });

  it("refuses empty and oversized files", () => {
    expect(() => checkBrandingImage("logoLight", new Uint8Array())).toThrow();
    expect(() => checkBrandingImage("icon", png(128, 128, 300 * 1024))).toThrow(/KB or smaller/);
    expect(() => checkBrandingImage("logoLight", png(10, 10, 1024 * 1024 + 1))).toThrow();
  });

  it("accepts a normal logo", () => {
    expect(checkBrandingImage("logoLight", png(300, 100))).toMatchObject({ contentType: "image/png" });
  });

  it("only takes a square PNG of 64 px or more as the tab icon", () => {
    expect(() => checkBrandingImage("icon", png(128, 64))).toThrow(/square/);
    expect(() => checkBrandingImage("icon", png(32, 32))).toThrow(/64/);
    expect(checkBrandingImage("icon", png(128, 128)).contentType).toBe("image/png");
    expect(() => checkBrandingImage("icon", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toThrow();
  });
});
