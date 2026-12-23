-- Tier 1.5: data model hardening (indexes, timestamps, version snapshots,
-- Stripe identifiers, webhook idempotency).
--
-- Timestamp columns are added with a temporary DEFAULT so existing rows can be
-- backfilled, then the default is dropped so the column definition matches the
-- Prisma datamodel (NOT NULL, no default) and no drift is reported.

-- AlterTable: Page
ALTER TABLE "Page" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Page" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Page" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable: Site
ALTER TABLE "Site" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Site" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Site" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE "Site" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Site" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "Site" ADD COLUMN "slug" TEXT;

-- Backfill a URL-safe slug for pre-existing sites from their name + id.
UPDATE "Site"
SET "slug" = trim(both '-' from regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g'))
             || '-' || lower(substr(replace("id", 'c', ''), 1, 8))
WHERE "slug" IS NULL;

-- AlterTable: UserSubscription
ALTER TABLE "UserSubscription" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "UserSubscription" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "UserSubscription" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE "UserSubscription" ADD COLUMN "stripeCustomerId" TEXT;
ALTER TABLE "UserSubscription" ADD COLUMN "stripeSubscriptionId" TEXT;

-- CreateTable
CREATE TABLE "SiteVersion" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessedWebhookEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteVersion_siteId_idx" ON "SiteVersion"("siteId");
CREATE UNIQUE INDEX "SiteVersion_siteId_version_key" ON "SiteVersion"("siteId", "version");
CREATE INDEX "Page_siteId_idx" ON "Page"("siteId");
CREATE UNIQUE INDEX "Site_slug_key" ON "Site"("slug");
CREATE INDEX "Site_ownerId_idx" ON "Site"("ownerId");
CREATE UNIQUE INDEX "UserSubscription_stripeCustomerId_key" ON "UserSubscription"("stripeCustomerId");
CREATE UNIQUE INDEX "UserSubscription_stripeSubscriptionId_key" ON "UserSubscription"("stripeSubscriptionId");
CREATE INDEX "UserSubscription_planId_idx" ON "UserSubscription"("planId");

-- AddForeignKey
ALTER TABLE "SiteVersion" ADD CONSTRAINT "SiteVersion_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
