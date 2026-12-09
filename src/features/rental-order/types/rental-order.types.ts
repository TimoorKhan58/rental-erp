import type { HireInPriceRule } from "@/shared/domain/hire-in-pricing";
import type { PaginationMeta } from "@/types/api";

export const RENTAL_ORDER_STATUSES = [
  "DRAFT",
  "CONFIRMED",
  "RESERVED",
  "DISPATCHED",
  "ON_RENT",
  "PARTIALLY_RETURNED",
  "RETURNED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type RentalOrderStatus = (typeof RENTAL_ORDER_STATUSES)[number];

/** Simple stages shown as tabs on the order list (usability revamp R3). */
export type RentalOrderStage =
  | "active"
  | "drafts"
  | "upcoming"
  | "out"
  | "late"
  | "finished"
  | "cancelled";

export type RentalReservationFilter =
  | "not-started"
  | "partial"
  | "complete";

export type RentalOrderItemResponse = {
  id: string;
  productId: string;
  quantity: number;
  dailyRate: number;
  reservedQuantity: number;
  startDate: string;
  endDate: string;
  numberOfDays: number;
};

export type RentalOrderResponse = {
  id: string;
  orderNumber: string;
  customerId: string;
  warehouseId: string;
  status: RentalOrderStatus;
  startDate: string;
  endDate: string;
  remarks: string | null;
  items: RentalOrderItemResponse[];
  createdById: string;
  createdAt: string;
  updatedAt: string;
};

export type RentalOrderListResponse = {
  items: RentalOrderResponse[];
  meta: PaginationMeta;
};

export type DateAwareAvailabilityResponse = {
  productId: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  quantityOnHand: number;
  reservedQuantity: number;
  currentAvailableQuantity: number;
  outstandingOutQuantity: number;
  baseCapacity: number;
  dateAwareCommittedQuantity: number;
  dateAwareAvailableQuantity: number;
  /** What can actually be reserved for these dates (QA-009). */
  bookableQuantity: number;
  /** Free on these dates but held by bookings on other dates. */
  heldForOtherDatesQuantity: number;
};

export type GetDateAwareAvailabilityParams = {
  productId: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  excludeRentalOrderId?: string;
};

export type RentalOrderItemShortfallResponse = {
  rentalOrderItemId: string;
  productId: string;
  requiredQuantity: number;
  ownedFulfillableQuantity: number;
  dateAwareAvailableQuantity: number;
  shortfallQuantity: number;
  alreadyExternallyRequestedQuantity: number;
  remainingShortfallQuantity: number;
  canSourceExternally: boolean;
  hireStartDate: string;
  hireEndDate: string;
};

export type RentalOrderShortfallResponse = {
  rentalOrderId: string;
  orderNumber: string;
  status: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  activeExternalRentalAgreementId: string | null;
  hasActiveExternalRentalAgreement: boolean;
  canSourceExternally: boolean;
  items: RentalOrderItemShortfallResponse[];
};

export type SourceRentalOrderExternallyPayload = {
  rentalOrderItemId: string;
  supplierId: string;
  quantity: number;
  unitCost: number;
  priceRule?: HireInPriceRule;
  sharePercent?: number | null;
};

export type RentalOrderSortField =
  | "orderNumber"
  | "eventStartDate"
  | "eventEndDate"
  | "status"
  | "createdAt";

export type ListRentalOrdersParams = {
  page?: number;
  pageSize?: number;
  sortBy?: RentalOrderSortField;
  sortOrder?: "asc" | "desc";
  search?: string;
  status?: RentalOrderStatus;
  stage?: RentalOrderStage;
  /** Filtered by the server, so every page of orders is searched. */
  reservationStatus?: RentalReservationFilter;
  customerId?: string;
  warehouseId?: string;
  /** Comma-separated order ids (at most 100): only these orders. */
  ids?: string;
  /** ISO date — include orders overlapping this range start. */
  eventFrom?: string;
  /** ISO date — include orders overlapping this range end. */
  eventTo?: string;
  /** "YYYY-MM-DD" — orders whose rental starts on or after this day. */
  startFrom?: string;
  /** "YYYY-MM-DD" — orders whose rental starts on or before this day. */
  startTo?: string;
};

export type GetRentalOrderSummaryParams = Omit<
  ListRentalOrdersParams,
  "page" | "pageSize" | "sortBy" | "sortOrder"
>;

export type RentalOrderSummaryResponse = {
  stats: {
    totalOrders: number;
    activeOrders: number;
    totalRevenue: number;
    draftCount: number;
    confirmedCount: number;
    reservedCount: number;
    cancelledCount: number;
    pendingActionCount: number;
  };
  statusCounts: Partial<Record<"all" | RentalOrderStatus, number>>;
  reservationStatusCounts: Partial<
    Record<"all" | "not-started" | "partial" | "complete", number>
  >;
};

export type RentalOrderLineItemPayload = {
  productId: string;
  quantity: number;
  dailyRate: number;
  startDate?: string;
  endDate?: string;
};

export type CreateRentalOrderPayload = {
  /** Same id on every try of one save, so a retry cannot make a second order. */
  id?: string;
  orderNumber?: string;
  customerId: string;
  warehouseId: string;
  startDate: string;
  endDate: string;
  remarks?: string | null;
  items: RentalOrderLineItemPayload[];
};

export type UpdateRentalOrderPayload = {
  customerId?: string;
  warehouseId?: string;
  startDate?: string;
  endDate?: string;
  remarks?: string | null;
  items?: RentalOrderLineItemPayload[];
};

export type ReserveRentalOrderPayload = {
  items: Array<{
    productId: string;
    quantity: number;
  }>;
};
