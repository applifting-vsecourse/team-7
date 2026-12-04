-- CreateEnum
CREATE TYPE "analytics_event_type" AS ENUM ('dog_created', 'plan_created', 'exercise_scheduled', 'result_saved', 'trial_started', 'subscription_paid', 'subscription_cancelled', 'subscription_resumed');

-- CreateTable
CREATE TABLE "analytics_event" (
    "id" TEXT NOT NULL,
    "type" "analytics_event_type" NOT NULL,
    "actorHash" CHAR(64) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "analytics_event_type_occurredAt_idx" ON "analytics_event"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_occurredAt_idx" ON "analytics_event"("occurredAt");

-- Backfill the history that existing rows still hold. Subscription changes
-- have no history (the table keeps only the current state), so trial
-- conversion and cancellations start counting from this migration.
-- actorHash must match sha256(userId) as hex in src/shared/analytics.
INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_dog_' || d."id", 'dog_created', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), d."createdAt"
FROM "dog" d;

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_plan_' || dd."dogId" || '_' || dd."disciplineId", 'plan_created', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), dd."createdAt"
FROM "dog_discipline" dd JOIN "dog" d ON d."id" = dd."dogId";

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_sched_' || s."id", 'exercise_scheduled', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), s."createdAt"
FROM "scheduled_exercise" s JOIN "dog" d ON d."id" = s."dogId"
WHERE s."kind" = 'exercise';

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_result_' || s."id", 'result_saved', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), s."completedAt"
FROM "scheduled_exercise" s JOIN "dog" d ON d."id" = s."dogId"
WHERE s."kind" = 'exercise' AND s."completedAt" IS NOT NULL AND s."deletedAt" IS NULL;
