"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ROUTES } from "@/config/routes";
import { canAccessNavHref } from "@/constants/navigation-access";
import { apiGet } from "@/lib/api/request";
import { formatCurrency } from "@/lib/utils";
import { useVisibleNavigation } from "./use-visible-navigation";

export type SearchHit = { key: string; title: string; detail?: string; href: string };
export type SearchSection = { label: string; hits: SearchHit[]; seeAllHref?: string };

type Paged<T> = { items: T[] };
const PER_SECTION = 4;

type Source = {
  label: string;
  listHref: string;
  api: string;
  toHit: (row: Record<string, unknown>) => SearchHit;
};

const SOURCES: Source[] = [
  {
    label: "Customers",
    listHref: ROUTES.customers,
    api: "/customers",
    toHit: (row) => ({
      key: `c-${row.id}`,
      title: String(row.name),
      detail: [row.customerCode, row.phone].filter(Boolean).join(" · "),
      href: ROUTES.customerDetail(String(row.id)),
    }),
  },
  {
    label: "Orders",
    listHref: ROUTES.rentalOrders,
    api: "/rental-orders",
    toHit: (row) => ({
      key: `o-${row.id}`,
      title: String(row.orderNumber),
      detail: String(row.status ?? "").replaceAll("_", " ").toLowerCase(),
      href: ROUTES.rentalOrderDetail(String(row.id)),
    }),
  },
  {
    label: "Invoices",
    listHref: ROUTES.rentalInvoices,
    api: "/rental-invoices",
    toHit: (row) => ({
      key: `i-${row.id}`,
      title: String(row.invoiceNumber),
      detail: Number(row.balance) > 0 ? `${formatCurrency(Number(row.balance))} to collect` : "Paid",
      href: ROUTES.rentalInvoiceDetail(String(row.id)),
    }),
  },
  {
    label: "Products",
    listHref: ROUTES.products,
    api: "/products",
    toHit: (row) => ({
      key: `p-${row.id}`,
      title: String(row.name),
      detail: String(row.productCode ?? ""),
      href: ROUTES.productDetail(String(row.id)),
    }),
  },
];

/** Menu pages whose name matches, e.g. "pay" → Payments (usability revamp R5). */
export function matchPages(
  query: string,
  groups: ReadonlyArray<{ items: ReadonlyArray<{ label: string; href: string }> }>,
): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return groups
    .flatMap((group) => group.items)
    .filter((item) => item.label.toLowerCase().includes(q))
    .slice(0, 3)
    .map((item) => ({ key: `page-${item.href}`, title: item.label, detail: "Open page", href: item.href }));
}

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * Real matches as you type: customers (name, code, phone), orders and
 * invoices (number), products, and menu pages (usability revamp R5). Only
 * lists the person may open are searched.
 */
export function useGlobalSearch(query: string) {
  const { groups, permissions, ready } = useVisibleNavigation();
  const term = useDebounced(query.trim(), 250);

  const sources = useMemo(
    () => SOURCES.filter((source) => !ready || canAccessNavHref(source.listHref, permissions)),
    [permissions, ready],
  );

  const results = useQuery({
    queryKey: ["app", "global-search", term, sources.map((source) => source.api)],
    enabled: term.length >= 2,
    staleTime: 30_000,
    queryFn: async (): Promise<SearchSection[]> => {
      const settled = await Promise.allSettled(
        sources.map((source) =>
          apiGet<Paged<Record<string, unknown>>>(source.api, {
            params: { search: term, page: 1, pageSize: PER_SECTION },
          }),
        ),
      );
      return sources.map((source, index) => {
        const outcome = settled[index]!;
        const rows = outcome.status === "fulfilled" ? (outcome.value.items ?? []) : [];
        return {
          label: source.label,
          hits: rows.slice(0, PER_SECTION).map(source.toHit),
          seeAllHref: `${source.listHref}?search=${encodeURIComponent(term)}`,
        };
      });
    },
  });

  const sections = useMemo<SearchSection[]>(() => {
    const pages = matchPages(term, groups);
    const found = (results.data ?? []).filter((section) => section.hits.length > 0);
    return pages.length > 0 ? [{ label: "Pages", hits: pages }, ...found] : found;
  }, [groups, results.data, term]);

  const searching = term.length >= 2 && (results.isFetching || term !== query.trim());

  return { sections, searching, groups };
}
