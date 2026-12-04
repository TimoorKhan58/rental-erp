"use client";

import Link from "next/link";
import { AppButton } from "@/components/design-system/button";
import { SectionCard } from "@/components/design-system/card";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import { formatDateTime } from "@/lib/utils";

type AuditSummary = {
  id: string;
  action: string;
  createdAt: string;
  userId: string | null;
};

type ProcurementDetailSectionsProps = {
  procurementId: string;
  auditLogs: AuditSummary[];
  auditTotal: number;
  canReadAudit: boolean;
  isLoading: boolean;
};

const ACTION_LABELS: Record<string, string> = {
  CREATE: "Purchase written down",
  UPDATE: "Changed",
  APPROVE: "Approved",
  RECEIVE: "Goods received",
  CANCEL: "Cancelled",
};

/** What happened to this purchase and when, newest first, in plain words. */
export function ProcurementAuditSection({
  procurementId,
  auditLogs,
  auditTotal,
  canReadAudit,
  isLoading,
  createdAt,
}: ProcurementDetailSectionsProps & { createdAt: string }) {
  const viewAll = (
    <AppButton
      variant="ghost"
      size="sm"
      render={<Link href={`${ROUTES.audit}?entityType=PurchaseOrder&entityId=${procurementId}`} />}
    >
      {auditTotal > auditLogs.length ? `All ${auditTotal}` : "Details"}
    </AppButton>
  );

  return (
    <SectionCard title="Activity" actions={canReadAudit && auditLogs.length > 0 ? viewAll : null}>
      {!canReadAudit || (!isLoading && auditLogs.length === 0) ? (
        <p className="text-sm text-muted-foreground">Written down on {formatDateTime(createdAt)}.</p>
      ) : isLoading ? (
        <LoadingState label="Loading activity..." />
      ) : (
        <ol className="relative space-y-4 border-l border-border pl-4">
          {auditLogs.map((log) => (
            <li key={log.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[20.5px] size-2.5 rounded-full border-2 border-background bg-primary"
              />
              <Link href={ROUTES.auditDetail(log.id)} className="text-sm font-medium hover:text-primary hover:underline">
                {ACTION_LABELS[log.action] ?? log.action.charAt(0) + log.action.slice(1).toLowerCase()}
              </Link>
              <p className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</p>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}
