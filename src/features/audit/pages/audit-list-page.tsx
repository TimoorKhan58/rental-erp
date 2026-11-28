"use client";

import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/layout";
import { AccessDeniedState, LoadingState } from "@/components/feedback";
import { useAuditPermissions } from "../hooks";
import { AuditListTable } from "../tables";

function AuditListContent() {
  return <AuditListTable />;
}

export function AuditListPage() {
  const { canRead, isLoading } = useAuditPermissions();

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Checking permissions..." />
      </PageContainer>
    );
  }

  if (!canRead) {
    return (
      <PageContainer>
        <AccessDeniedState description="You do not have permission to view audit logs." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Activity log"
        description="Every change made in RentCore: who did it, what changed and when. Read only."
        breadcrumbs={[
          { label: "Activity log" },
        ]}
      />

      <Suspense fallback={<LoadingState label="Loading audit logs..." />}>
        <AuditListContent />
      </Suspense>
    </PageContainer>
  );
}
