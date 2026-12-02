"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query";
import { toAllGoodInspectPayload } from "../mappers";
import {
  completeReturn,
  getReturn,
  inspectReturn,
  receiveReturn,
} from "../services/return.service";
import type { ReturnResponse } from "../types";

function reason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "it did not finish";
}

/**
 * Moves a just-saved return on in one step (quick flows): marks it received
 * and, when everything came back fine, checks every item as good and
 * finishes it. It never throws: the return is already saved, so it says what
 * is left. A step already done (by an earlier try) is skipped. Resolves true
 * when the return is finished.
 */
export function useFinishReturn() {
  const queryClient = useQueryClient();

  return async (returnRecord: ReturnResponse, { allGood }: { allGood: boolean }): Promise<boolean> => {
    let finished = false;
    try {
      let current = await getReturn(returnRecord.id);
      if (current.status === "DRAFT") {
        current = await receiveReturn(current.id);
      }
      if (!allGood) {
        toast.success(`${returnRecord.returnNumber} is received. Now count what is damaged or missing.`);
      } else {
        if (current.status === "RECEIVED") {
          current = await inspectReturn(current.id, toAllGoodInspectPayload(current));
        }
        if (current.status === "INSPECTED") {
          await completeReturn(current.id);
        }
        toast.success(`${returnRecord.returnNumber} is finished. Everything is checked as good.`);
        finished = true;
      }
    } catch (error) {
      toast.warning(
        `${returnRecord.returnNumber} is saved, but finishing it did not complete (${reason(error)}). Carry on from here.`,
        { duration: 10_000 },
      );
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.returns.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dispatches.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.rentalOrders.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.stockMovements.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.externalRentals.all }),
    ]);
    return finished;
  };
}
