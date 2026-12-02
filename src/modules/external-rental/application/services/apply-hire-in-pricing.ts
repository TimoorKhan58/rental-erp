import type { CreateExternalRentalAgreementData } from "@/modules/external-rental/domain";
import type { RentalOrder } from "@/modules/rental-order/domain/rental-order.entity";
import {
  hireDays,
  priceHiredItem,
  type HireInPriceRule,
  type HireInPricing,
} from "@/shared/domain/hire-in-pricing";
import { UnprocessableError } from "@/shared/infrastructure/errors";

/**
 * Works out each hired item's cost from the chosen rule and keeps how it was
 * worked out, for the supplier bill. The price sent for each line is the
 * supplier's price (per item, or per item per day); for a share it is not
 * used, because the cost follows what the customer is charged.
 */
export function applyHireInPricing(
  data: CreateExternalRentalAgreementData,
  order: Pick<RentalOrder, "items">,
  rule: HireInPriceRule,
  sharePercent: number | null | undefined,
): CreateExternalRentalAgreementData {
  if (rule === "SHARE" && !(sharePercent && sharePercent > 0 && sharePercent <= 100)) {
    throw new UnprocessableError({
      message: "Enter the supplier's share of the customer price, between 1 and 100 %.",
      details: { field: "sharePercent" },
    });
  }

  const days = hireDays(data.hireStartDate, data.hireEndDate);
  const pricing: HireInPricing = {
    rule,
    sharePercent: rule === "SHARE" ? (sharePercent ?? null) : null,
    lines: [],
  };

  const items = data.items.map((item) => {
    const orderLine = order.items.find((line) => line.id === item.rentalOrderItemId);
    if (orderLine === undefined) {
      throw new UnprocessableError({
        message: "Rental order item does not belong to this rental order",
        details: { rentalOrderItemId: item.rentalOrderItemId },
      });
    }
    const priced = priceHiredItem(rule, {
      rate: item.unitCost,
      sharePercent: pricing.sharePercent,
      hireDays: days,
      customerDailyRate: orderLine.dailyRate,
      customerDays: orderLine.numberOfDays,
    });
    pricing.lines.push({ rentalOrderItemId: item.rentalOrderItemId, ...priced.line });
    return { ...item, unitCost: priced.unitCost };
  });

  return { ...data, items, pricing };
}
