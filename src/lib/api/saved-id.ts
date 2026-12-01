/**
 * The record an earlier try of this save already stored, when the server
 * refused a repeat because the details changed in between. Null otherwise.
 */
export function getSavedId(error: unknown): string | null {
  const details = (error as { details?: { savedId?: unknown } } | null)?.details;
  return typeof details?.savedId === "string" ? details.savedId : null;
}
