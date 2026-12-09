"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { queryKeys } from "@/lib/query/keys";

import { getDispatches } from "../services/dispatch.service";
import type { DispatchResponse } from "../types";

const MAX_IDS = 100;

/**
 * Loads exactly the dispatches a list page shows (for example the returns
 * list), so each row shows its dispatch number however old it is, not a raw
 * id. Huge-data test, 2026-12-09.
 */
export function useDispatchesByIds(
  ids: ReadonlyArray<string | null | undefined>,
): ReadonlyMap<string, DispatchResponse> {
  const wanted = useMemo(
    () =>
      [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))]
        .sort()
        .slice(0, MAX_IDS),
    [ids],
  );
  const joined = wanted.join(",");

  const query = useQuery({
    queryKey: queryKeys.dispatches.list({ ids: joined, pageSize: MAX_IDS }),
    queryFn: () => getDispatches({ ids: joined, page: 1, pageSize: MAX_IDS }),
    enabled: wanted.length > 0,
    staleTime: 5 * 60_000,
  });

  return useMemo(
    () => new Map((query.data?.items ?? []).map((dispatch) => [dispatch.id, dispatch])),
    [query.data],
  );
}
