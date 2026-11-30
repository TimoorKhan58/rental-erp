import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BrandingFavicon } from "./branding-favicon";

describe("BrandingFavicon", () => {
  afterEach(() => {
    document.head.querySelectorAll('link[rel~="icon"]').forEach((link) => link.remove());
  });

  it("points the standard icon link at the business icon instead of removing it", () => {
    // The standard link is owned by React/Next.js. Removing it made React crash
    // on the next in-page change, so tabs and calendar arrows did nothing.
    const standard = document.createElement("link");
    standard.rel = "icon";
    standard.href = "/favicon.ico";
    standard.setAttribute("sizes", "any");
    document.head.appendChild(standard);

    render(<BrandingFavicon href="/api/branding/assets/icon.png" />);

    expect(standard.isConnected).toBe(true);
    expect(standard.getAttribute("href")).toBe("/api/branding/assets/icon.png");
    expect(standard.hasAttribute("sizes")).toBe(false);
    expect(document.head.querySelectorAll('link[rel~="icon"]')).toHaveLength(1);
  });

  it("re-points an icon link added later, as Next.js does when moving between pages", async () => {
    render(<BrandingFavicon href="/api/branding/assets/icon.png" />);
    const added = document.createElement("link");
    added.rel = "icon";
    added.href = "/favicon.ico";
    document.head.appendChild(added);

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(added.isConnected).toBe(true);
    expect(added.getAttribute("href")).toBe("/api/branding/assets/icon.png");
  });

  it("adds the business icon when the page has none", () => {
    render(<BrandingFavicon href="/api/branding/assets/icon.png" />);
    const links = document.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute("href")).toBe("/api/branding/assets/icon.png");
  });
});
