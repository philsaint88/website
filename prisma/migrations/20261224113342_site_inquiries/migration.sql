-- CreateTable
CREATE TABLE "SiteInquiry" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteInquiry_siteId_createdAt_idx" ON "SiteInquiry"("siteId", "createdAt");

-- AddForeignKey
ALTER TABLE "SiteInquiry" ADD CONSTRAINT "SiteInquiry_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
