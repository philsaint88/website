-- P1 hardening:
-- * User.tokenVersion revokes existing sessions after a credential change.
-- * SubscriptionPlan.stripePriceId caches the Stripe price per plan.
-- * Site custom-domain mapping + DNS verification state.

ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "stripePriceId" TEXT;
ALTER TABLE "Site" ADD COLUMN "customDomain" TEXT;
ALTER TABLE "Site" ADD COLUMN "domainVerifyToken" TEXT;
ALTER TABLE "Site" ADD COLUMN "domainVerifiedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "SubscriptionPlan_stripePriceId_key" ON "SubscriptionPlan"("stripePriceId");
CREATE UNIQUE INDEX "Site_customDomain_key" ON "Site"("customDomain");
