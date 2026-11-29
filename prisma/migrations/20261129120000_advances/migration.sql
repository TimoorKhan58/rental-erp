-- CreateEnum
CREATE TYPE "AdvanceStatus" AS ENUM ('ACTIVE', 'VOID');

-- CreateTable
CREATE TABLE "advances" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL DEFAULT rentcore_current_organization_id(),
    "advanceNumber" TEXT NOT NULL,
    "rentalOrderId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "advanceDate" TIMESTAMP(3) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "status" "AdvanceStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "advances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "advance_applications" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL DEFAULT rentcore_current_organization_id(),
    "advanceId" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "advance_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "advances_rentalOrderId_idx" ON "advances"("rentalOrderId");

-- CreateIndex
CREATE INDEX "advances_customerId_idx" ON "advances"("customerId");

-- CreateIndex
CREATE INDEX "advances_organizationId_idx" ON "advances"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "advances_organizationId_advanceNumber_key" ON "advances"("organizationId", "advanceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "advance_applications_paymentId_key" ON "advance_applications"("paymentId");

-- CreateIndex
CREATE INDEX "advance_applications_advanceId_idx" ON "advance_applications"("advanceId");

-- CreateIndex
CREATE INDEX "advance_applications_organizationId_idx" ON "advance_applications"("organizationId");

-- AddForeignKey
ALTER TABLE "advances" ADD CONSTRAINT "advances_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advances" ADD CONSTRAINT "advances_rentalOrderId_fkey" FOREIGN KEY ("rentalOrderId") REFERENCES "rental_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advances" ADD CONSTRAINT "advances_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advances" ADD CONSTRAINT "advances_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advance_applications" ADD CONSTRAINT "advance_applications_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advance_applications" ADD CONSTRAINT "advance_applications_advanceId_fkey" FOREIGN KEY ("advanceId") REFERENCES "advances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advance_applications" ADD CONSTRAINT "advance_applications_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "external_rental_agreement_items_agreementId_rentalOrderItemId_k" RENAME TO "external_rental_agreement_items_agreementId_rentalOrderItem_key";

-- Advances are per-business like every other table: lock rows to the
-- current business (row-level security) and refuse cross-business references.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['advances', 'advance_applications']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS rentcore_organization_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY rentcore_organization_isolation ON %I
         USING (public.rentcore_row_allowed("organizationId"))
         WITH CHECK (public.rentcore_row_allowed("organizationId"))',
      t
    );
  END LOOP;
END;
$$;

CREATE TRIGGER rentcore_same_organization BEFORE INSERT OR UPDATE ON "advances"
FOR EACH ROW EXECUTE FUNCTION rentcore_assert_same_organization(
  'createdById', 'users', 'id',
  'customerId', 'customers', 'id',
  'rentalOrderId', 'rental_orders', 'id'
);

CREATE TRIGGER rentcore_same_organization BEFORE INSERT OR UPDATE ON "advance_applications"
FOR EACH ROW EXECUTE FUNCTION rentcore_assert_same_organization(
  'advanceId', 'advances', 'id',
  'paymentId', 'payments', 'id'
);
