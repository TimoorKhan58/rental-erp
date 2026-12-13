import { z } from "zod";

import { buildBusinessInsights, resolveBusinessInsightsWindow } from "@/modules/reporting/domain/business-insights.rules";
import {
  BUSINESS_INSIGHTS_PERIOD_MONTHS,
  type BusinessInsights,
  type BusinessInsightsPeriodMonths,
} from "@/modules/reporting/domain/business-insights.types";
import type { IReportingRepository } from "@/modules/reporting/domain/reporting.repository.interface";
import { parseRequest } from "@/shared/application/validation";
import { getBusinessTimeZone } from "@/shared/infrastructure/time/business-clock";
import { businessDay } from "@/shared/infrastructure/time/business-day";

export const BusinessInsightsQuerySchema = z.object({
  from: z.iso.date().min(10).optional(),
  to: z.iso.date().optional(),
  comparison: z.enum(["prior","year"]).optional(),
  months: z
    .enum(BUSINESS_INSIGHTS_PERIOD_MONTHS.map(String) as [string, ...string[]])
    .optional(),
}).refine(({from,to}) => {
  if (!from && !to) return true;
  if (!from || !to || from < "2000-01-01") return false;
  const span = Date.parse(to) - Date.parse(from);
  return span >= 0 && span < 365 * 86400000;
}, "Provide a valid date range of up to 365 days.");

export type BusinessInsightsQueryInput = z.input<typeof BusinessInsightsQuerySchema>;

/** Dashboard business insights for the last 3, 6, 12 (default) or 24 months. */
export class GetBusinessInsightsService {
  constructor(
    private readonly reportingRepository: IReportingRepository,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(input: BusinessInsightsQueryInput = {}): Promise<BusinessInsights> {
    const query = parseRequest(BusinessInsightsQuerySchema, input);
    const months = Number(query.months ?? 12) as BusinessInsightsPeriodMonths;
    const now = this.clock();
    const timeZone = await getBusinessTimeZone();
    const businessToday = businessDay(timeZone, now);
    const range = query.from && query.to
      ? { from: query.from, to: query.to, comparison: query.comparison ?? "prior" as const } : undefined;
    const window = resolveBusinessInsightsWindow(months, businessToday, range);
    const since = new Date(
      Math.min(window.previousFrom.getTime() - 86400000, window.seasonFrom.getTime()),
    );

    const source = await this.reportingRepository.getBusinessInsightsSource(since);

    return buildBusinessInsights({ source, range, months, businessToday, now, timeZone });
  }
}
