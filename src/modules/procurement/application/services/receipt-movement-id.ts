import { createHash } from "node:crypto";

/**
 * The stock movement id for one product of one receipt. Always the same for
 * the same pair, so a repeated receipt finds what it already added.
 */
export function receiptMovementId(receiptId: string, productId: string): string {
  const bytes = createHash("sha256")
    .update(`${receiptId.toLowerCase()}:${productId.toLowerCase()}`)
    .digest()
    .subarray(0, 16);
  // Version 8 ("made by the app") and the standard variant.
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
