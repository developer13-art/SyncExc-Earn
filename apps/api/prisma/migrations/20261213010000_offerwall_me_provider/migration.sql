ALTER TABLE "Conversion"
  ALTER COLUMN "taskAttemptId" DROP NOT NULL,
  ADD COLUMN "userId" TEXT;

ALTER TABLE "Conversion"
  ADD CONSTRAINT "Conversion_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Conversion_userId_idx" ON "Conversion"("userId");

CREATE TABLE "OfferwallMeIntegration" (
  "id" TEXT NOT NULL DEFAULT 'offerwall-me',
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "integrationStatus" TEXT NOT NULL DEFAULT 'unconfigured',
  "lastSuccessfulRequest" TIMESTAMP(3),
  "lastErrorAt" TIMESTAMP(3),
  "lastErrorCode" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfferwallMeIntegration_pkey" PRIMARY KEY ("id")
);

INSERT INTO "OfferwallMeIntegration" ("id", "enabled", "integrationStatus", "updatedAt")
VALUES ('offerwall-me', false, 'unconfigured', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "LedgerAccount" ("id", "accountCode", "accountName", "accountType", "currency", "status", "createdAt")
VALUES ('offerwall-recovery-receivable', '1110', 'Offerwall Reward Recovery Receivables', 'asset', 'NGN', 'active', CURRENT_TIMESTAMP)
ON CONFLICT ("accountCode") DO NOTHING;

CREATE TABLE "OfferwallMeCampaign" (
  "id" TEXT NOT NULL,
  "campaignType" TEXT NOT NULL,
  "providerCampaignId" TEXT NOT NULL,
  "metadata" JSONB NOT NULL,
  "rewardAmountKobo" INTEGER,
  "currency" TEXT NOT NULL DEFAULT 'NGN',
  "payoutUsd" DECIMAL(18,6),
  "countryEligibility" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "active" BOOLEAN NOT NULL DEFAULT true,
  "lastSynchronizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OfferwallMeCampaign_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OfferwallMeCampaign_campaignType_providerCampaignId_key"
  ON "OfferwallMeCampaign"("campaignType", "providerCampaignId");
CREATE INDEX "OfferwallMeCampaign_campaignType_active_idx"
  ON "OfferwallMeCampaign"("campaignType", "active");
CREATE INDEX "OfferwallMeCampaign_lastSynchronizedAt_idx"
  ON "OfferwallMeCampaign"("lastSynchronizedAt");

CREATE TABLE "OfferwallMeTransaction" (
  "id" TEXT NOT NULL,
  "providerTransactionId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "conversionId" TEXT,
  "campaignId" TEXT,
  "offerName" TEXT NOT NULL,
  "offerType" TEXT NOT NULL,
  "rewardAmountKobo" INTEGER NOT NULL,
  "rewardName" TEXT NOT NULL,
  "rewardValue" DECIMAL(18,6),
  "payoutUsd" DECIMAL(18,6),
  "status" TEXT NOT NULL,
  "rawCallback" JSONB NOT NULL,
  "signatureVerified" BOOLEAN NOT NULL DEFAULT true,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "reversedAt" TIMESTAMP(3),
  CONSTRAINT "OfferwallMeTransaction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfferwallMeTransaction_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OfferwallMeTransaction_conversionId_fkey"
    FOREIGN KEY ("conversionId") REFERENCES "Conversion"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "OfferwallMeTransaction_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "OfferwallMeCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "OfferwallMeTransaction_providerTransactionId_key"
  ON "OfferwallMeTransaction"("providerTransactionId");
CREATE UNIQUE INDEX "OfferwallMeTransaction_conversionId_key"
  ON "OfferwallMeTransaction"("conversionId");
CREATE INDEX "OfferwallMeTransaction_userId_receivedAt_idx"
  ON "OfferwallMeTransaction"("userId", "receivedAt");
CREATE INDEX "OfferwallMeTransaction_status_receivedAt_idx"
  ON "OfferwallMeTransaction"("status", "receivedAt");
CREATE INDEX "OfferwallMeTransaction_offerType_idx"
  ON "OfferwallMeTransaction"("offerType");

CREATE TABLE "OfferwallMeSubmission" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "campaignId" TEXT,
  "providerTaskId" TEXT NOT NULL,
  "rewardAmountKobo" INTEGER,
  "proofType" TEXT NOT NULL,
  "submissionReference" TEXT,
  "providerResponse" JSONB NOT NULL,
  "approvalStatus" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OfferwallMeSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfferwallMeSubmission_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OfferwallMeSubmission_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "OfferwallMeCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "OfferwallMeSubmission_userId_submittedAt_idx"
  ON "OfferwallMeSubmission"("userId", "submittedAt");
CREATE INDEX "OfferwallMeSubmission_providerTaskId_idx"
  ON "OfferwallMeSubmission"("providerTaskId");
CREATE INDEX "OfferwallMeSubmission_approvalStatus_idx"
  ON "OfferwallMeSubmission"("approvalStatus");

CREATE TABLE "OfferwallMeLaunch" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "campaignType" TEXT NOT NULL,
  "providerCampaignId" TEXT,
  "trackingUrlCiphertext" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "openedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfferwallMeLaunch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OfferwallMeLaunch_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "OfferwallMeLaunch_userId_expiresAt_idx"
  ON "OfferwallMeLaunch"("userId", "expiresAt");
CREATE INDEX "OfferwallMeLaunch_expiresAt_idx"
  ON "OfferwallMeLaunch"("expiresAt");