"use client";

import { useEffect } from "react";

/** Points every icon link in <head> at the business icon. Returns whether any exist. */
function pointIconsAt(href: string): boolean {
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
  links.forEach((link) => {
    if (link.getAttribute("href") !== href) {
      link.setAttribute("href", href);
      link.setAttribute("type", "image/png");
      link.removeAttribute("sizes");
    }
  });
  return links.length > 0;
}

/**
 * Makes sure the browser tab shows the business's icon: every icon link,
 * including the standard RentCore one, is pointed at it.
 *
 * The links are re-pointed, never removed. React and Next.js own the standard
 * icon link; removing it made React crash ("Cannot read properties of null
 * (reading 'removeChild')") on the next in-page change, so tabs, filters and
 * the calendar arrows changed the address but not the page. Next.js adds the
 * standard link again when moving between pages, so new links are watched for.
 */
export function BrandingFavicon({ href }: { href: string }) {
  useEffect(() => {
    if (!pointIconsAt(href)) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/png";
      link.href = href;
      document.head.appendChild(link);
    }

    const observer = new MutationObserver(() => {
      pointIconsAt(href);
    });
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["href"],
    });
    return () => observer.disconnect();
  }, [href]);

  return null;
}
