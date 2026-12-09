import { z } from "zod";

import { UUIDSchema } from "./common-schemas";

/** At most this many ids in one request (one page of the API). */
export const MAX_ID_LIST = 100;

/**
 * "Only these records": comma-separated ids from the URL, or the list itself
 * when input is checked a second time (route, then service). Lets a list page
 * load exactly the related records its rows show, however old they are.
 * Huge-data test, 2026-12-09.
 */
export const IdListSchema = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((value) =>
    value === undefined
      ? undefined
      : [
          ...new Set(
            (Array.isArray(value) ? value : value.split(","))
              .map((id) => id.trim())
              .filter(Boolean),
          ),
        ],
  )
  .pipe(z.array(UUIDSchema).max(MAX_ID_LIST, `Ask for at most ${MAX_ID_LIST} at once`).optional());
