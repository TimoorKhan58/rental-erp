"use client";

import { useEffect } from "react";

/**
 * Makes sure the browser tab shows the business's icon: the standard RentCore
 * icon link is removed so the browser cannot pick it instead.
 */
export function BrandingFavicon({ href }: { href: string }) {
  useEffect(() => {
    const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
    let found = false;
    links.forEach((link) => {
      if (link.getAttribute("href") === href) {
        found = true;
      } else {
        link.remove();
      }
    });
    if (!found) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/png";
      link.href = href;
      document.head.appendChild(link);
    }
  }, [href]);

  return null;
}
