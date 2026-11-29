-- CreateEnum
CREATE TYPE "BrandingAssetKind" AS ENUM ('LOGO_LIGHT', 'LOGO_DARK', 'ICON');

-- CreateTable
CREATE TABLE "branding_settings" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL DEFAULT rentcore_current_organization_id(),
    "themePreset" TEXT NOT NULL DEFAULT 'rentcore',
    "primaryColor" TEXT,
    "sidebarColor" TEXT,
    "fontKey" TEXT NOT NULL DEFAULT 'hanken',
    "cornerStyle" TEXT NOT NULL DEFAULT 'standard',
    "sidebarLogoSize" TEXT NOT NULL DEFAULT 'medium',
    "defaultAppearance" TEXT NOT NULL DEFAULT 'light',
    "logoLightAssetId" UUID,
    "logoDarkAssetId" UUID,
    "iconAssetId" UUID,
    "letterheadPreset" TEXT NOT NULL DEFAULT 'classic',
    "showLogo" BOOLEAN NOT NULL DEFAULT true,
    "logoAlign" TEXT NOT NULL DEFAULT 'left',
    "logoSize" TEXT NOT NULL DEFAULT 'medium',
    "nameSize" TEXT NOT NULL DEFAULT 'medium',
    "ruleStyle" TEXT NOT NULL DEFAULT 'thin',
    "tagline" TEXT NOT NULL DEFAULT '',
    "showAddress" BOOLEAN NOT NULL DEFAULT true,
    "showContact" BOOLEAN NOT NULL DEFAULT true,
    "showTaxId" BOOLEAN NOT NULL DEFAULT true,
    "inkMode" TEXT NOT NULL DEFAULT 'black',
    "stationeryMode" BOOLEAN NOT NULL DEFAULT false,
    "stationeryTopMm" INTEGER NOT NULL DEFAULT 40,
    "footerText" TEXT NOT NULL DEFAULT '',
    "footerAlign" TEXT NOT NULL DEFAULT 'centre',
    "updatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branding_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branding_assets" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL DEFAULT rentcore_current_organization_id(),
    "kind" "BrandingAssetKind" NOT NULL,
    "contentType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branding_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "branding_settings_organizationId_key" ON "branding_settings"("organizationId");

-- CreateIndex
CREATE INDEX "branding_assets_organizationId_idx" ON "branding_assets"("organizationId");

-- AddForeignKey
ALTER TABLE "branding_settings" ADD CONSTRAINT "branding_settings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branding_assets" ADD CONSTRAINT "branding_assets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Branding is per business like every other table: lock rows to the
-- current business (row-level security).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['branding_settings', 'branding_assets']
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
