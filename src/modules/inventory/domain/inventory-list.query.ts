import type { InventoryStockStatus } from "./inventory-summary.types";

export interface InventoryListQuery {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  search?: string;
  productId?: string;
  warehouseId?: string;
  isActive?: boolean;
  /** Worked out from stock, held and limits; see deriveInventoryStockStatus. */
  stockStatus?: InventoryStockStatus;
}
