-- Why a handler cancelled Plus (#196): one row per cancellation, reason and
-- detail optional, so the revenue analytics can count reasons per period.

-- CreateEnum
CREATE TYPE "CancellationReason" AS ENUM ('too_expensive', 'free_is_enough', 'training_less', 'missing_feature', 'not_working', 'other');

-- CreateTable
CREATE TABLE "subscription_cancellation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" "CancellationReason",
    "detail" VARCHAR(300),
    "cancelledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_cancellation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subscription_cancellation_cancelledAt_idx" ON "subscription_cancellation"("cancelledAt");

-- CreateIndex
CREATE INDEX "subscription_cancellation_userId_idx" ON "subscription_cancellation"("userId");

-- AddForeignKey
ALTER TABLE "subscription_cancellation" ADD CONSTRAINT "subscription_cancellation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
