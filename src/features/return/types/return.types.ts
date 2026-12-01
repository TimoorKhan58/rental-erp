import type { PaginationMeta } from "@/types/api";

export const RETURN_STATUSES = [
  "DRAFT",
  "RECEIVED",
  "INSPECTED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export type ReturnItemResponse = {
  id: string;
  rentalOrderItemId: string;
  dispatchItemId: string | null;
  returnedQuantity: number;
  ownedQuantity: number | null;
  externalQuantity: number | null;
  goodQuantity: number;
  damagedQuantity: number;
  lostQuantity: number;
  missingQuantity: number;
  ownedGoodQuantity: number;
  ownedDamagedQuantity: number;
  ownedLostQuantity: number;
  externalGoodQuantity: number;
  externalDamagedQuantity: number;
  externalLostQuantity: number;
  notes: string | null;
};

export type ReturnResponse = {
  id: string;
  returnNumber: string;
  rentalOrderId: string;
  dispatchId: string;
  returnDate: string;
  remarks: string | null;
  status: ReturnStatus;
  receivedAt: string | null;
  inspectedAt: string | null;
  completedAt: string | null;
  items: ReturnItemResponse[];
  createdById: string;
  createdAt: string;
  updatedAt: string;
};

export type ReturnListResponse = {
  items: ReturnResponse[];
  meta: PaginationMeta;
};

export type ReturnSortField =
  | "returnNumber"
  | "inspectionDate"
  | "status"
  | "createdAt";

export type ListReturnsParams = {
  page?: number;
  pageSize?: number;
  sortBy?: ReturnSortField;
  sortOrder?: "asc" | "desc";
  search?: string;
  status?: ReturnStatus;
  rentalOrderId?: string;
  dispatchId?: string;
  returnDateFrom?: string;
  returnDateTo?: string;
};

export type GetReturnSummaryParams = Omit<
  ListReturnsParams,
  "page" | "pageSize" | "sortBy" | "sortOrder"
>;

export type ReturnSummaryStats = {
  totalReturns: number;
  activeReturns: number;
  pendingActionCount: number;
  awaitingInspectionCount: number;
  completedCount: number;
  totalReturnedUnits: number;
};

export type ReturnSummaryResponse = {
  stats: ReturnSummaryStats;
  statusCounts: Partial<Record<"all" | ReturnStatus, number>>;
};

export type ReturnLineItemPayload = {
  rentalOrderItemId: string;
  dispatchItemId?: string | null;
  quantity: number;
  ownedQuantity?: number | null;
  externalQuantity?: number | null;
  notes?: string | null;
};

export type CreateReturnPayload = {
  /** Same id on every try of one save, so a repeat cannot be saved twice. */
  id?: string;
  returnNumber?: string;
  rentalOrderId: string;
  dispatchId: string;
  returnDate: string;
  remarks?: string | null;
  items: ReturnLineItemPayload[];
};

export type UpdateReturnPayload = {
  returnDate?: string;
  remarks?: string | null;
  items?: ReturnLineItemPayload[];
};

export type InspectReturnItemPayload = {
  rentalOrderItemId: string;
  goodQuantity: number;
  damagedQuantity: number;
  lostQuantity: number;
  missingQuantity: number;
  ownedGoodQuantity?: number;
  ownedDamagedQuantity?: number;
  ownedLostQuantity?: number;
  externalGoodQuantity?: number;
  externalDamagedQuantity?: number;
  externalLostQuantity?: number;
  notes?: string | null;
};

export type InspectReturnPayload = {
  items: InspectReturnItemPayload[];
};
