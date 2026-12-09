"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { queryKeys } from "@/lib/query/keys";

import { getRentalOrders } from "../services/rental-order.service";
import type { RentalOrderResponse } from "../types";

/** The API returns at most this many rows per page. */
const MAX_IDS = 100;

/**
 * Loads exactly the orders a list page shows, so a dispatch, return or invoice
 * row can show its order number (and customer, warehouse) however old the
 * order is. Lists used to look these up among the newest 100 orders only and
 * showed a raw id for anything older (huge-data test, 2026-12-09).
 */
export function useRentalOrdersByIds(
  ids: ReadonlyArray<string | null | undefined>,
): ReadonlyMap<string, RentalOrderResponse> {
  const wanted = useMemo(
    () =>
      [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))]
        .sort()
        .slice(0, MAX_IDS),
    [ids],
  );
  const joined = wanted.join(",");

  const query = useQuery({
    queryKey: queryKeys.rentalOrders.list({ ids: joined, pageSize: MAX_IDS }),
    queryFn: () => getRentalOrders({ ids: joined, page: 1, pageSize: MAX_IDS }),
    enabled: wanted.length > 0,
    staleTime: 5 * 60_000,
  });

  return useMemo(
    () => new Map((query.data?.items ?? []).map((order) => [order.id, order])),
    [query.data],
  );
}

/** `base` with the given entries added on top (page lookups win). */
export function withEntries<V>(
  base: ReadonlyMap<string, V>,
  entries: Iterable<readonly [string, V]>,
): Map<string, V> {
  const merged = new Map(base);
  for (const [key, value] of entries) {
    merged.set(key, value);
  }
  return merged;
}
