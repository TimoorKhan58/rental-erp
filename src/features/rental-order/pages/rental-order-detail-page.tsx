"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRightIcon, PencilIcon, PhoneIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { OrderAdvancesCard } from "@/features/advance/order-advances-card";
import { RentalOrderBillingSection } from "@/features/rental-invoice/components";
import { SectionCard } from "@/components/design-system/card";
import { AppButton } from "@/components/design-system/button";
import { LoadingState } from "@/components/feedback";
import { Card, CardContent } from "@/components/ui/card";
import { ROUTES } from "@/config/routes";
import { formatCurrency, formatDate, formatDateTime, pluralWord } from "@/lib/utils";
import { useCustomer } from "@/features/customer/hooks";
import { useWarehouse } from "@/features/warehouse/hooks";
import {
  calculateOrderTotalFromItems,
  calculateOrderRentalDays,
  canCancelRentalOrder,
  canConfirmRentalOrder,
  canEditRentalOrder,
  canReserveRentalOrder,
  deriveReservationStatus,
  getOrderReservedUnits,
} from "../mappers";
import {
  useRentalOrder,
  useRentalOrderFilterOptions,
  useRentalOrderPermissions,
} from "../hooks";
import { RentalOrderStatusBadge } from "../components/rental-order-status-badge";
import { RentalReservationBadge } from "../components/rental-reservation-badge";
import { RentalOrderReservationProgressBar } from "../components/rental-order-reservation-progress-bar";
import { RentalOrderProgress, type OrderInvoiceStatus } from "../components/rental-order-progress";
import { useRentalInvoices } from "@/features/rental-invoice/hooks";
import { RentalOrderNextStep, getRentalOrderNextStep } from "../components/rental-order-next-step";
import { RentalOrderLineItemsTable } from "../components/rental-order-line-items-table";
import { RentalOrderShortfallSection } from "../components/rental-order-shortfall-section";
import { RentalOrderDispatchesSection } from "@/features/dispatch/components";
import { RentalOrderReturnsSection } from "@/features/return/components";
import { CancelRentalOrderDialog } from "../dialogs/cancel-rental-order-dialog";
import { ConfirmRentalOrderDialog } from "../dialogs/confirm-rental-order-dialog";
import { ReserveRentalOrderDialog } from "../dialogs/reserve-rental-order-dialog";

type RentalOrderDetailPageProps = {
  orderId: string;
};

/** One fact in the summary row: a small label over its value. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[length:var(--text-small)] text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

export function RentalOrderDetailPage({ orderId }: RentalOrderDetailPageProps) {
  const router = useRouter();
  const { data: order, isLoading, isError, error, refetch } = useRentalOrder(orderId);
  // Same query as the billing section below, so it is fetched once.
  const invoicesQuery = useRentalInvoices({
    rentalOrderId: orderId,
    page: 1,
    pageSize: 10,
    sortOrder: "desc",
  });
  const invoiceStatus: OrderInvoiceStatus | null =
    invoicesQuery.data?.items.find((invoice) => invoice.status !== "VOID")?.status ?? null;
  const { canUpdate, canConfirm, canReserve, canCancel } = useRentalOrderPermissions();
  const { productLabelById, productNameById, customerLabelById, warehouseLabelById } =
    useRentalOrderFilterOptions();
  const { data: customer } = useCustomer(order?.customerId ?? "");
  const { data: warehouse } = useWarehouse(order?.warehouseId ?? "");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const metrics = useMemo(() => {
    if (!order) {
      return null;
    }

    const rentalDays = calculateOrderRentalDays(order);
    const orderTotal = calculateOrderTotalFromItems(order.items);
    const { reserved, total } = getOrderReservedUnits(order);

    return {
      rentalDays,
      orderTotal,
      reserved,
      total,
      reservationStatus: deriveReservationStatus(order),
    };
  }, [order]);

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading rental order details..." />
      </PageContainer>
    );
  }

  if (isError || !order || !metrics) {
    return (
      <PageContainer>
        <div
          className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
          role="alert"
        >
          <p className="text-sm font-medium">Rental order not found</p>
          <p className="text-sm text-muted-foreground">
            {error?.message ?? "The requested rental order could not be loaded."}
          </p>
          <div className="flex gap-2">
            <AppButton variant="outline" onClick={() => void refetch()}>
              Try again
            </AppButton>
            <AppButton variant="outline" render={<Link href={ROUTES.rentalOrders} />}>
              Back to list
            </AppButton>
          </div>
        </div>
      </PageContainer>
    );
  }

  const nextStep = getRentalOrderNextStep({ ...order, invoiceStatus });
  // Reservation details only matter until the items are sent out.
  const isPreparing = ["DRAFT", "CONFIRMED", "RESERVED"].includes(order.status);
  const customerName = customer?.name ?? customerLabelById.get(order.customerId) ?? order.customerId;
  const warehouseName =
    warehouse?.name ?? warehouseLabelById.get(order.warehouseId) ?? order.warehouseId;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={customerName}
        description={`Order ${order.orderNumber} · created ${formatDate(order.createdAt)}`}
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Orders", href: ROUTES.rentalOrders },
          { label: order.orderNumber },
        ]}
        actions={
          <>
            {canUpdate && canEditRentalOrder(order.status) ? (
              <AppButton
                variant="outline"
                leftIcon={<PencilIcon className="size-4" aria-hidden="true" />}
                render={<Link href={ROUTES.rentalOrderEdit(order.id)} />}
              >
                Edit
              </AppButton>
            ) : null}
            {canCancel && canCancelRentalOrder(order.status, order.items) ? (
              <AppButton
                variant="destructive"
                leftIcon={<XIcon className="size-4" aria-hidden="true" />}
                onClick={() => setCancelOpen(true)}
              >
                Cancel
              </AppButton>
            ) : null}
          </>
        }
      />

      {/*
        One summary card (UI revamp step 5): where the order is, what to do
        next, and the few facts people check, each said once. The dates used
        to appear three times and every fact had its own box.
      */}
      <Card className="overflow-hidden border-border">
        <CardContent className="space-y-5 p-4 md:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <RentalOrderStatusBadge status={order.status} />
              {isPreparing ? <RentalReservationBadge status={metrics.reservationStatus} /> : null}
            </div>
            <div className="sm:text-right">
              <p className="text-[length:var(--text-small)] text-muted-foreground">Order value</p>
              <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
                {formatCurrency(metrics.orderTotal)}
              </p>
            </div>
          </div>

          <RentalOrderProgress
            status={order.status}
            invoiceStatus={invoiceStatus}
            late={nextStep.tone === "urgent"}
          />

          <RentalOrderNextStep
            step={nextStep}
            allowed={
              nextStep.action?.kind === "confirm"
                ? canConfirm && canConfirmRentalOrder(order.status)
                : nextStep.action?.kind === "reserve"
                  ? canReserve && canReserveRentalOrder(order.status)
                  : true
            }
            onConfirm={() => setConfirmOpen(true)}
            onReserve={() => setReserveOpen(true)}
          />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 lg:grid-cols-4">
            <Fact label="Dates">
              {formatDate(order.startDate)} – {formatDate(order.endDate)}
              <span className="block text-[length:var(--text-small)] font-normal text-muted-foreground">
                {metrics.rentalDays} {pluralWord(metrics.rentalDays, "day")}
              </span>
            </Fact>
            {isPreparing ? (
              <Fact label="Stock held">
                <span className="tabular-nums">
                  {metrics.reserved.toLocaleString()} of {metrics.total.toLocaleString()}
                </span>
                <span className="mt-1.5 block max-w-40">
                  <RentalOrderReservationProgressBar reserved={metrics.reserved} total={metrics.total} />
                </span>
              </Fact>
            ) : (
              <Fact label="Items">
                <span className="tabular-nums">{metrics.total.toLocaleString()}</span>
                <span className="block text-[length:var(--text-small)] font-normal text-muted-foreground">
                  {order.items.length} {pluralWord(order.items.length, "product")}
                </span>
              </Fact>
            )}
            <Fact label="Warehouse">
              {warehouse ? (
                <Link href={ROUTES.warehouseDetail(warehouse.id)} className="hover:text-primary hover:underline">
                  {warehouseName}
                </Link>
              ) : (
                warehouseName
              )}
            </Fact>
            <Fact label="Last updated">
              <span className="font-normal">{formatDateTime(order.updatedAt)}</span>
            </Fact>
          </dl>
        </CardContent>
      </Card>

      <div className="app-grid">
        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-8">
          <SectionCard title="Items">
            <RentalOrderLineItemsTable
              items={order.items}
              productLabelById={productLabelById}
              productNameById={productNameById}
              showReservation={isPreparing}
              orderStartDate={order.startDate}
              orderEndDate={order.endDate}
            />
          </SectionCard>

          {isPreparing ? (
            <RentalOrderShortfallSection
              orderId={order.id}
              orderNumber={order.orderNumber}
              productLabelById={productLabelById}
            />
          ) : null}

          <RentalOrderDispatchesSection rentalOrderId={order.id} orderStatus={order.status} />

          <RentalOrderReturnsSection rentalOrderId={order.id} orderStatus={order.status} />

          <OrderAdvancesCard rentalOrderId={order.id} orderStatus={order.status} />

          <RentalOrderBillingSection
            rentalOrderId={order.id}
            rentalOrderStatus={order.status}
            canGenerate={order.status === "COMPLETED"}
          />

          {order.remarks ? (
            <SectionCard title="Remarks">
              <p className="text-sm text-muted-foreground">{order.remarks}</p>
            </SectionCard>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-4">
          <SectionCard
            title="Customer"
            actions={
              customer ? (
                <AppButton
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />}
                  render={<Link href={ROUTES.customerDetail(customer.id)} />}
                >
                  Open
                </AppButton>
              ) : null
            }
          >
            <div className="space-y-2 text-sm">
              <p className="font-medium">{customerName}</p>
              {customer?.phone ? (
                <a
                  href={`tel:${customer.phone}`}
                  className="flex items-center gap-2 text-foreground hover:text-primary hover:underline"
                >
                  <PhoneIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {customer.phone}
                </a>
              ) : null}
              {customer?.address ? <p className="text-muted-foreground">{customer.address}</p> : null}
              {customer?.customerCode ? (
                <p className="text-[length:var(--text-small)] text-muted-foreground">
                  Customer code {customer.customerCode}
                </p>
              ) : null}
            </div>
          </SectionCard>
        </div>
      </div>

      <ConfirmRentalOrderDialog order={order} open={confirmOpen} onOpenChange={setConfirmOpen} />

      <ReserveRentalOrderDialog order={order} open={reserveOpen} onOpenChange={setReserveOpen} />

      <CancelRentalOrderDialog
        order={order}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={() => router.push(ROUTES.rentalOrders)}
      />
    </PageContainer>
  );
}
