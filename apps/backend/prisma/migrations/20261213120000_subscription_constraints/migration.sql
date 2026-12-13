BEGIN;

CREATE TYPE "billing_period" AS ENUM ('yearly', 'monthly');

-- Match the existing yearly fallback for legacy values outside the API enum.
ALTER TABLE "subscription" ALTER COLUMN "billingPeriod" DROP DEFAULT;

ALTER TABLE "subscription"
  ALTER COLUMN "billingPeriod" TYPE "billing_period" USING (
    CASE WHEN "billingPeriod" = 'monthly' THEN 'monthly' ELSE 'yearly' END
  )::"billing_period";

ALTER TABLE "subscription" ALTER COLUMN "billingPeriod" SET DEFAULT 'yearly';

-- Clear stale or foreign choices that subscriptionAccess already ignores.
UPDATE "subscription" AS s
SET "activeDogId" = NULL
WHERE "activeDogId" IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM "dog" AS d WHERE d."id" = s."activeDogId" AND d."userId" = s."userId"
);

ALTER TABLE "subscription" ADD CONSTRAINT "subscription_activeDogId_fkey"
  FOREIGN KEY ("activeDogId") REFERENCES "dog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "subscription_activeDogId_idx" ON "subscription"("activeDogId");
CREATE INDEX "video_exerciseId_idx" ON "video"("exerciseId");

COMMIT;
