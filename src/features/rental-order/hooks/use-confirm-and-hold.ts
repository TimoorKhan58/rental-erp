"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query";
import { pluralWord } from "@/lib/utils";
import { getRemainingReserveQuantity } from "../mappers";
import {
  confirmRentalOrder,
  getDateAwareAvailability,
  reserveRentalOrder,
} from "../services/rental-order.service";
import type { RentalOrderResponse } from "../types";

function reason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "it did not finish";
}

/** How many of each product to keep aside: what is still needed, as far as stock allows. */
export function planHold(
  order: Pick<RentalOrderResponse, "items">,
  bookableByProduct: ReadonlyMap<string, number>,
): { items: Array<{ productId: string; quantity: number }>; needed: number; held: number } {
  const neededByProduct = new Map<string, number>();
  for (const item of order.items) {
    const remaining = getRemainingReserveQuantity(item);
    if (remaining > 0) {
      neededByProduct.set(item.productId, (neededByProduct.get(item.productId) ?? 0) + remaining);
    }
  }

  let needed = 0;
  let held = 0;
  const items: Array<{ productId: string; quantity: number }> = [];
  for (const [productId, quantity] of neededByProduct) {
    const canHold = Math.max(0, Math.min(quantity, bookableByProduct.get(productId) ?? 0));
    needed += quantity;
    held += canHold;
    if (canHold > 0) items.push({ productId, quantity: canHold });
  }
  return { items, needed, held };
}

/**
 * Confirms a just-saved order and keeps aside the stock it needs, as one step
 * (quick flows). Whatever is short stays on the order for "Hire from supplier".
 * It never throws: the order is already saved, so it says what is left instead.
 */
export function useConfirmAndHold() {
  const queryClient = useQueryClient();

  return async (order: RentalOrderResponse, { hold }: { hold: boolean }): Promise<void> => {
    try {
      await confirmRentalOrder(order.id);
    } catch (error) {
      toast.warning(
        `Order ${order.orderNumber} is saved, but confirming it did not finish (${reason(error)}). Confirm it on its page.`,
        { duration: 10_000 },
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all });
      return;
    }

    if (!hold) {
      toast.success(`Order ${order.orderNumber} is saved and confirmed.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all });
      return;
    }

    try {
      const productIds = [...new Set(order.items.map((item) => item.productId))];
      // A product this warehouse does not stock has nothing to keep aside.
      const availability = await Promise.allSettled(
        productIds.map((productId) =>
          getDateAwareAvailability({
            productId,
            warehouseId: order.warehouseId,
            startDate: order.startDate,
            endDate: order.endDate,
            excludeRentalOrderId: order.id,
          }),
        ),
      );
      const plan = planHold(
        order,
        new Map(
          availability.flatMap((row) =>
            row.status === "fulfilled" ? [[row.value.productId, row.value.bookableQuantity] as const] : [],
          ),
        ),
      );
      if (plan.items.length > 0) {
        await reserveRentalOrder(order.id, { items: plan.items });
      }

      const short = plan.needed - plan.held;
      if (short === 0) {
        toast.success(
          `Order ${order.orderNumber} is confirmed and all ${plan.held.toLocaleString()} ${pluralWord(plan.held, "item")} are kept aside.`,
        );
      } else {
        toast.warning(
          `Order ${order.orderNumber} is confirmed. ${plan.held.toLocaleString()} of ${plan.needed.toLocaleString()} items are kept aside; ${short.toLocaleString()} are short. Hire the rest from a supplier on the order page.`,
          { duration: 10_000 },
        );
      }
    } catch (error) {
      toast.warning(
        `Order ${order.orderNumber} is confirmed, but keeping the stock aside did not finish (${reason(error)}). Use "Reserve items" on its page.`,
        { duration: 10_000 },
      );
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all }),
    ]);
  };
}
