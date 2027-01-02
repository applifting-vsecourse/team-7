CREATE TYPE "SharedPageAction" AS ENUM ('opened', 'clicked', 'registered');
CREATE TABLE "shared_page_event" (
  "id" TEXT PRIMARY KEY,
  "type" "SharedPageAction" NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "linkHash" TEXT NOT NULL
);
CREATE INDEX "shared_page_event_occurredAt_idx" ON "shared_page_event"("occurredAt");

CREATE TABLE "revenue_event" (
  "paymentId" INTEGER PRIMARY KEY,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "actorHash" TEXT NOT NULL,
  "billingPeriod" "billing_period" NOT NULL,
  "amountCzk" INTEGER NOT NULL
);
CREATE INDEX "revenue_event_paidAt_idx" ON "revenue_event"("paidAt");

-- Match recordPayment and analyticsActor. Failed attempts have no settlement.
INSERT INTO "revenue_event" ("paymentId", "paidAt", "actorHash", "billingPeriod", "amountCzk")
SELECT "id", "paidAt", encode(sha256(convert_to("userId", 'UTF8')), 'hex'), "billingPeriod", "amountCzk"
FROM "subscription_payment" WHERE "paidAt" IS NOT NULL;
