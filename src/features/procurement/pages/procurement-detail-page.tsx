"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRightIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  WarehouseIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { SectionCard } from "@/components/design-system/card";
import { Card, CardContent } from "@/components/ui/card";
import { NextStepCard } from "@/components/shared";
import { SupplierPaymentsSection } from "../components/supplier-payments-section";
import { ProcurementInventoryImpactSection } from "../components/procurement-inventory-impact-section";
import { ProcurementAuditSection } from "../components/procurement-detail-sections";
import { ProcurementProgress } from "../components/procurement-progress";
import { ProcurementItemsList } from "../components/procurement-items-list";
import { useSupplierPaymentPermissions } from "../hooks/use-supplier-payment";
import {
  deliveryDaysLate,
  getPurchaseNextStep,
  receivedCount,
} from "../mappers/procurement-progress.mapper";
import { AppButton } from "@/components/design-system/button";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import { formatCurrency, formatDate, pluralWord } from "@/lib/utils";
import { useSupplier } from "@/features/supplier/hooks";
import { useWarehouse } from "@/features/warehouse/hooks";
import {
  canApproveProcurement,
  canCancelProcurement,
  canEditProcurement,
  canReceiveProcurement,
} from "../mappers";
import {
  useProcurement,
  useProcurementFilterOptions,
  useProcurementPermissions,
  useProcurementRelatedData,
} from "../hooks";
import { ProcurementStatusBadge } from "../components/procurement-status-badge";
import { ApproveProcurementDialog } from "../dialogs/approve-procurement-dialog";
import { CancelProcurementDialog } from "../dialogs/cancel-procurement-dialog";
import { ReceiveProcurementDialog } from "../dialogs/receive-procurement-dialog";

type ProcurementDetailPageProps = {
  procurementId: string;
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

export function ProcurementDetailPage({ procurementId }: ProcurementDetailPageProps) {
  const router = useRouter();
  const { data: procurement, isLoading, isError, error, refetch } = useProcurement(procurementId);
  const { canUpdate, canApprove, canReceive, canCancel } = useProcurementPermissions();
  const { productLabelById, supplierLabelById, warehouseLabelById } =
    useProcurementFilterOptions();
  const { data: supplier } = useSupplier(procurement?.supplierId ?? "");
  const { data: warehouse } = useWarehouse(procurement?.warehouseId ?? "");
  const relatedData = useProcurementRelatedData(procurement);

  const [approveOpen, setApproveOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const { canCreate: canCreatePayment } = useSupplierPaymentPermissions();

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading purchase order details..." />
      </PageContainer>
    );
  }

  if (isError || !procurement) {
    return (
      <PageContainer>
        <div
          className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
          role="alert"
        >
          <p className="text-sm font-medium">Purchase order not found</p>
          <p className="text-sm text-muted-foreground">
            {error?.message ?? "The requested purchase order could not be loaded."}
          </p>
          <div className="flex gap-2">
            <AppButton variant="outline" onClick={() => void refetch()}>
              Try again
            </AppButton>
            <AppButton variant="outline" render={<Link href={ROUTES.procurements} />}>
              Back to list
            </AppButton>
          </div>
        </div>
      </PageContainer>
    );
  }

  const orderTotal = procurement.orderTotal;
  const { received, ordered } = receivedCount(procurement.items);
  const nextStep = getPurchaseNextStep(procurement);
  const lateDays = deliveryDaysLate(procurement);
  const supplierName = (
    supplier?.name ??
    supplierLabelById.get(procurement.supplierId) ??
    procurement.supplierId
  ).replace(/^.*? — /, "");
  const warehouseName = warehouse?.name ?? warehouseLabelById.get(procurement.warehouseId) ?? "—";
  const nextAllowed =
    nextStep.action?.kind === "approve"
      ? canApprove && canApproveProcurement(procurement.status)
      : nextStep.action?.kind === "receive"
        ? canReceive && canReceiveProcurement(procurement.status)
        : nextStep.action?.kind === "pay"
          ? canCreatePayment
          : true;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={supplierName}
        description={`Purchase ${procurement.poNumber} · ordered ${formatDate(procurement.orderDate)}`}
        breadcrumbs={[
          { label: "Dashboard", href: ROUTES.dashboard },
          { label: "Purchases", href: ROUTES.procurements },
          { label: procurement.poNumber },
        ]}
        actions={
          <>
            {canUpdate && canEditProcurement(procurement.status) ? (
              <AppButton
                variant="outline"
                leftIcon={<PencilIcon className="size-4" aria-hidden="true" />}
                render={<Link href={ROUTES.procurementEdit(procurement.id)} />}
              >
                Edit
              </AppButton>
            ) : null}
            {canCancel && canCancelProcurement(procurement.status, procurement.items) ? (
              <AppButton
                variant="outline"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                leftIcon={<XIcon className="size-4" aria-hidden="true" />}
                onClick={() => setCancelOpen(true)}
              >
                Cancel purchase
              </AppButton>
            ) : null}
          </>
        }
      />

      {/*
        One summary card, like an order's: where the purchase is, the one
        thing to do next, and the few facts people check. The money used to be
        shown three times and the facts were spread over seven cards.
      */}
      <Card className="overflow-hidden border-border">
        <CardContent className="space-y-5 p-4 md:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <ProcurementStatusBadge status={procurement.status} />
              {lateDays > 0 ? (
                <span className="rounded-full bg-warning-muted px-2 py-0.5 text-xs font-medium text-warning-foreground">
                  Delivery {lateDays} {pluralWord(lateDays, "day")} late
                </span>
              ) : null}
            </div>
            <div className="sm:text-right">
              <p className="text-[length:var(--text-small)] text-muted-foreground">Order total</p>
              <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
                {formatCurrency(orderTotal)}
              </p>
              {procurement.status !== "CANCELLED" && procurement.status !== "DRAFT" && orderTotal > 0 ? (
                <p className="text-[length:var(--text-small)] text-muted-foreground">
                  {procurement.balance > 0 ? (
                    <>
                      <span className="font-medium text-foreground tabular-nums">
                        {formatCurrency(procurement.balance)}
                      </span>{" "}
                      still owed
                    </>
                  ) : (
                    <span className="font-medium text-success">Paid in full</span>
                  )}
                </p>
              ) : null}
            </div>
          </div>

          <ProcurementProgress procurement={procurement} />

          {procurement.status !== "CANCELLED" ? (
            <NextStepCard
              step={nextStep}
              allowed={nextAllowed}
              onAction={(kind) => {
                if (kind === "approve") setApproveOpen(true);
                else if (kind === "receive") setReceiveOpen(true);
                else setPayOpen(true);
              }}
            />
          ) : null}

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 lg:grid-cols-4">
            <Fact label="Ordered">{formatDate(procurement.orderDate)}</Fact>
            <Fact label="Expected">
              {procurement.expectedDate ? (
                <span className={lateDays > 0 ? "text-warning-foreground" : undefined}>
                  {formatDate(procurement.expectedDate)}
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">Not set</span>
              )}
            </Fact>
            <Fact label="Arrived">
              <span className="tabular-nums">
                {received.toLocaleString()} of {ordered.toLocaleString()}
              </span>
              <span className="mt-1.5 block h-1.5 max-w-40 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-success"
                  style={{ width: `${ordered > 0 ? Math.min(100, (received / ordered) * 100) : 0}%` }}
                />
              </span>
            </Fact>
            <Fact label="Delivers to">
              {warehouse ? (
                <Link href={ROUTES.warehouseDetail(warehouse.id)} className="hover:text-primary hover:underline">
                  {warehouseName}
                </Link>
              ) : (
                warehouseName
              )}
            </Fact>
          </dl>
        </CardContent>
      </Card>

      <div className="app-grid">
        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-8">
          <SectionCard
            title="Items"
            description={`${procurement.items.length} ${pluralWord(procurement.items.length, "product")} · ${ordered.toLocaleString()} ${pluralWord(ordered, "item")}`}
          >
            <ProcurementItemsList procurement={procurement} productLabelById={productLabelById} />
          </SectionCard>

          <SupplierPaymentsSection
            procurement={procurement}
            recordOpen={payOpen}
            onRecordOpenChange={setPayOpen}
          />

          <ProcurementInventoryImpactSection procurement={procurement} />
        </div>

        <div className="min-w-0 space-y-6 sm:col-span-6 lg:col-span-4">
          <SectionCard
            title="Supplier"
            actions={
              supplier ? (
                <AppButton
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />}
                  render={<Link href={ROUTES.supplierDetail(supplier.id)} />}
                >
                  Open
                </AppButton>
              ) : null
            }
          >
            <div className="space-y-2 text-sm">
              <p className="font-medium">{supplierName}</p>
              {supplier?.phone ? (
                <a
                  href={`tel:${supplier.phone}`}
                  className="flex items-center gap-2 text-foreground hover:text-primary hover:underline"
                >
                  <PhoneIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {supplier.phone}
                </a>
              ) : null}
              {supplier?.email ? (
                <a
                  href={`mailto:${supplier.email}`}
                  className="flex items-center gap-2 break-all text-foreground hover:text-primary hover:underline"
                >
                  <MailIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {supplier.email}
                </a>
              ) : null}
              {supplier?.address ? <p className="text-muted-foreground">{supplier.address}</p> : null}
            </div>
          </SectionCard>

          <SectionCard title="Delivers to">
            <div className="space-y-1 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <WarehouseIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                {warehouseName}
              </p>
              {warehouse?.address ? <p className="text-muted-foreground">{warehouse.address}</p> : null}
            </div>
          </SectionCard>

          {procurement.remarks?.trim() ? (
            <SectionCard title="Notes">
              <p className="text-sm whitespace-pre-line text-muted-foreground">{procurement.remarks}</p>
            </SectionCard>
          ) : null}

          <ProcurementAuditSection
            procurementId={procurement.id}
            auditLogs={relatedData.auditLogs}
            auditTotal={relatedData.auditTotal}
            canReadAudit={relatedData.permissions.canReadAudit}
            isLoading={relatedData.isLoading}
            createdAt={procurement.createdAt}
          />
        </div>
      </div>

      <ApproveProcurementDialog
        procurement={procurement}
        open={approveOpen}
        onOpenChange={setApproveOpen}
      />

      <ReceiveProcurementDialog
        procurement={procurement}
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
      />

      <CancelProcurementDialog
        procurement={procurement}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={() => router.push(ROUTES.procurements)}
      />
    </PageContainer>
  );
}
