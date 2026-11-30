"use client";

import { useSyncExternalStore } from "react";

/**
 * True while the window matches a CSS media query, e.g. "(max-width: 767px)".
 * False on the server and wherever matchMedia is missing (tests), so pages
 * render their desktop layout first and switch after hydration.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}
