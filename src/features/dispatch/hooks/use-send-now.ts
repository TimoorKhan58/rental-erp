"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query";
import { completeDispatch, getDispatch, updateDispatch } from "../services/dispatch.service";
import type { DispatchResponse } from "../types";

function reason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "it did not finish";
}

/**
 * Marks a just-saved dispatch ready and sent, as one step (quick flows).
 * It never throws: the dispatch is already saved, so it says what is left.
 * Resolves true when the dispatch is sent.
 * A step already done (by an earlier try) is skipped.
 */
export function useSendNow() {
  const queryClient = useQueryClient();

  return async (dispatch: DispatchResponse): Promise<boolean> => {
    let done = false;
    try {
      // An earlier try may have got further than this copy shows.
      let current = await getDispatch(dispatch.id);
      if (current.status === "DRAFT") {
        current = await updateDispatch(current.id, { markReady: true });
      }
      if (current.status === "READY") {
        await completeDispatch(current.id);
      }
      toast.success(`${dispatch.dispatchNumber} is sent. The items are now out with the customer.`);
      done = true;
    } catch (error) {
      toast.warning(
        `${dispatch.dispatchNumber} is saved, but marking it as sent did not finish (${reason(error)}). Use "Mark as sent" here.`,
        { duration: 10_000 },
      );
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.dispatches.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.stockMovements.all }),
    ]);
    return done;
  };
}
