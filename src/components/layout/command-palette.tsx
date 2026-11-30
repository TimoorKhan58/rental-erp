"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ArrowRightIcon, CornerDownLeftIcon, SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlobalSearch, type SearchHit } from "./global-search";
import { useQuickActions } from "./quick-actions";

type PaletteItem = SearchHit & { icon?: ReactNode; index?: number };
type PaletteSection = { label: string; items: PaletteItem[] };

/** True when a key press is meant for a text field, not a shortcut. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/**
 * Opens the search window with Ctrl+K (⌘K on a Mac) or "/" from anywhere
 * in the app, unless the person is typing in a field.
 */
export function useCommandPaletteShortcut(onOpen: () => void) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isK = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      const isSlash = event.key === "/" && !event.ctrlKey && !event.metaKey && !isTyping(event.target);
      if (isK || isSlash) {
        event.preventDefault();
        onOpen();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onOpen]);
}

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * CommandPalette: one search window for the whole app (UI revamp step 4).
 * Empty, it offers the "New" shortcuts and every page; typing searches
 * customers, orders, invoices, products and pages. Arrow keys move, Enter
 * opens, Esc closes.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[var(--z-modal-backdrop)] bg-black/30 data-open:animate-in data-open:fade-in-0" />
        <DialogPrimitive.Popup
          className="fixed top-[10vh] left-1/2 z-[var(--z-modal)] flex max-h-[75vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-soft-md outline-none data-open:animate-in data-open:fade-in-0"
        >
          <DialogPrimitive.Title className="sr-only">Search RentCore</DialogPrimitive.Title>
          {/* Remounts on every open, so it always starts empty. */}
          {open ? <PaletteBody onClose={() => onOpenChange(false)} /> : null}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const { sections: found, searching, groups } = useGlobalSearch(query);
  const quickActions = useQuickActions();
  const typed = query.trim().length >= 2;

  const sections = useMemo<PaletteSection[]>(() => {
    if (typed) {
      return found.map((section) => ({
        label: section.label,
        items: [
          ...section.hits,
          ...(section.seeAllHref
            ? [
                {
                  key: `all-${section.label}`,
                  title: `See all ${section.label.toLowerCase()} matching “${query.trim()}”`,
                  href: section.seeAllHref,
                  icon: <ArrowRightIcon className="size-4" aria-hidden="true" />,
                },
              ]
            : []),
        ],
      }));
    }
    const pages = groups.flatMap((group) =>
      group.items.map((item) => ({
        key: `page-${item.href}`,
        title: item.label,
        detail: group.label === item.label ? undefined : group.label,
        href: item.href,
      })),
    );
    return [
      ...(quickActions.length > 0
        ? [
            {
              label: "Create",
              items: quickActions.map((action) => ({
                key: `new-${action.href}`,
                title: action.label,
                href: action.href,
                icon: <action.icon className="size-4" aria-hidden="true" />,
              })),
            },
          ]
        : []),
      { label: "Go to", items: pages },
    ];
  }, [found, groups, query, quickActions, typed]);

  // Number every row once, so arrow keys and the list agree on positions.
  const numbered = useMemo(() => {
    let next = 0;
    return sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({ ...item, index: next++ })),
    }));
  }, [sections]);
  const flat = useMemo(() => numbered.flatMap((section) => section.items), [numbered]);
  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);

  // Keep the highlighted row in view while moving with the arrow keys.
  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on listId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-3">
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((current) => (flat.length === 0 ? 0 : (current + 1) % flat.length));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((current) => (flat.length === 0 ? 0 : (current - 1 + flat.length) % flat.length));
            } else if (event.key === "Enter" && activeIndex >= 0) {
              event.preventDefault();
              go(flat[activeIndex]!.href);
            }
          }}
          placeholder="Search customers, orders, invoices…"
          className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-label="Search customers, orders, invoices, products and pages"
        />
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground sm:inline">
          Esc
        </kbd>
      </div>

      <div id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {typed && flat.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground" role="status">
            {searching ? "Searching…" : `Nothing found for “${query.trim()}”.`}
          </p>
        ) : null}
        {numbered.map((section) =>
          section.items.length === 0 ? null : (
            <div key={section.label} role="group" aria-label={section.label} className="pb-1">
              <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground" aria-hidden="true">
                {section.label}
              </p>
              {section.items.map((item) => {
                const itemIndex = item.index;
                const selected = itemIndex === activeIndex;
                return (
                  <div
                    key={item.key}
                    id={optionId(itemIndex)}
                    role="option"
                    aria-selected={selected}
                    onMouseMove={() => setActive(itemIndex)}
                    onClick={() => go(item.href)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm",
                      selected ? "bg-muted text-foreground" : "text-foreground",
                    )}
                  >
                    {item.icon ? <span className="text-muted-foreground">{item.icon}</span> : null}
                    <span className="min-w-0 flex-1 truncate">{item.title}</span>
                    {item.detail ? (
                      <span className="shrink-0 truncate text-xs text-muted-foreground">{item.detail}</span>
                    ) : null}
                    {selected ? (
                      <CornerDownLeftIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ),
        )}
      </div>

      <div className="hidden items-center gap-4 border-t border-border px-3 py-2 text-xs text-muted-foreground sm:flex">
        <span>
          <kbd className="font-sans">↑</kbd> <kbd className="font-sans">↓</kbd> to move
        </span>
        <span>
          <kbd className="font-sans">Enter</kbd> to open
        </span>
        <span>
          <kbd className="font-sans">Esc</kbd> to close
        </span>
      </div>
    </>
  );
}
