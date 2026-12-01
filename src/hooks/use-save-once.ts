"use client";

import { useRef } from "react";
import { getSavedId } from "@/lib/api/saved-id";
import { newUuid } from "@/lib/utils/new-uuid";

/**
 * Saves a new record once, however often Save is pressed. Every try sends the
 * same id, so the server recognises a repeat, and a second click while a save
 * runs is ignored. `open` is called with the record that was saved.
 */
export function useSaveOnce(open: (id: string) => void) {
  const recordId = useRef<string | null>(null);
  // A double click lands before the button can switch itself off.
  const saving = useRef(false);

  return async (save: (id: string) => Promise<{ id: string }>): Promise<void> => {
    if (saving.current) return;
    saving.current = true;
    recordId.current ??= newUuid();

    let savedId: string;
    try {
      savedId = (await save(recordId.current)).id;
    } catch (error) {
      // Saved by an earlier try, and changed since: its message is already
      // shown, so open that record.
      const earlierId = getSavedId(error);
      if (earlierId === null) {
        saving.current = false;
        throw error;
      }
      savedId = earlierId;
    }
    // Stays locked: the page is being left.
    open(savedId);
  };
}
