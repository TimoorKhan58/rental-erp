import type { InsightRange } from "@/modules/reporting/domain/business-insights.types";
import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api";
import { queryKeys } from "@/lib/query";

import type { BusinessInsights, BusinessInsightsPeriodMonths } from "./business-insights.types";

export function fetchBusinessInsights(months: BusinessInsightsPeriodMonths, range?: InsightRange): Promise<BusinessInsights> {
  return apiGet<BusinessInsights>("/reports/business-insights", {
    params: { months: String(months), ...range },
  });
}

export function useBusinessInsights(months: BusinessInsightsPeriodMonths, enabled = true, range?: InsightRange) {
  return useQuery({
    queryKey: [...queryKeys.dashboard.all, "business-insights", months, range] as const,
    queryFn: () => fetchBusinessInsights(months, range),
    enabled,
    staleTime: 5 * 60_000,
  });
}
