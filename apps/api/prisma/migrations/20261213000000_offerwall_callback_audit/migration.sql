ALTER TABLE "ProviderCallback"
  ADD COLUMN "eventKey" TEXT,
  ADD COLUMN "offerType" TEXT,
  ADD COLUMN "errorReason" TEXT,
  ADD COLUMN "httpResponse" TEXT,
  ALTER COLUMN "providerId" DROP NOT NULL;

CREATE UNIQUE INDEX "ProviderCallback_eventKey_key" ON "ProviderCallback"("eventKey");
