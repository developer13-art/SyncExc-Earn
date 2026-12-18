ALTER TABLE "OfferwallMeIntegration"
  ADD COLUMN "placementCurrency" TEXT NOT NULL DEFAULT 'NGN',
  ADD COLUMN "currencyConfirmedAt" TIMESTAMP(3),
  ADD COLUMN "currencyConfirmedBy" TEXT,
  ADD COLUMN "currencyConfirmationEvidence" TEXT,
  ADD COLUMN "incentivizedTrafficConfirmedAt" TIMESTAMP(3),
  ADD COLUMN "incentivizedTrafficConfirmedBy" TEXT,
  ADD COLUMN "incentivizedTrafficEvidence" TEXT,
  ADD COLUMN "highRewardReviewThresholdKobo" INTEGER NOT NULL DEFAULT 500000;

ALTER TABLE "OfferwallMeCampaign"
  ADD COLUMN "providerRewardAmount" DECIMAL(18,2),
  ADD COLUMN "providerRewardCurrency" TEXT,
  ADD COLUMN "userRewardAmountKobo" INTEGER,
  ADD COLUMN "destinationHost" TEXT,
  ADD COLUMN "eligibilityStatus" TEXT NOT NULL DEFAULT 'REVIEW',
  ADD COLUMN "eligibilityReasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "eligibilityDataHash" TEXT,
  ADD COLUMN "nigeriaConfirmed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "incentivizedConfirmed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "currencyConfirmed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "decisionByUserId" TEXT,
  ADD COLUMN "decisionAt" TIMESTAMP(3),
  ADD COLUMN "manualDecisionReason" TEXT,
  ADD COLUMN "suspendedAt" TIMESTAMP(3),
  ADD COLUMN "suspensionReason" TEXT;

ALTER TABLE "OfferwallMeCampaign"
  ADD CONSTRAINT "OfferwallMeCampaign_decisionByUserId_fkey"
  FOREIGN KEY ("decisionByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "OfferwallMeCampaign_eligibilityStatus_active_idx"
  ON "OfferwallMeCampaign"("eligibilityStatus", "active", "suspendedAt");

UPDATE "OfferwallMeCampaign"
SET "eligibilityStatus" = 'REVIEW',
    "eligibilityReasons" = ARRAY['requires_reclassification']::TEXT[],
    "nigeriaConfirmed" = false,
    "incentivizedConfirmed" = false,
    "currencyConfirmed" = false;

CREATE TABLE "OfferwallMeEligibilityReview" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "action" TEXT NOT NULL,
  "fromStatus" TEXT,
  "toStatus" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfferwallMeEligibilityReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfferwallMeEligibilityReview_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "OfferwallMeCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "OfferwallMeEligibilityReview_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "OfferwallMeEligibilityReview_campaignId_createdAt_idx"
  ON "OfferwallMeEligibilityReview"("campaignId", "createdAt");
CREATE INDEX "OfferwallMeEligibilityReview_actorUserId_createdAt_idx"
  ON "OfferwallMeEligibilityReview"("actorUserId", "createdAt");
