-- Cancellation reasons outlive the account (#196): subscription_cancellation
-- becomes anonymous, so its counts keep matching the subscription_cancelled
-- analytics events. The free text and its link to the handler move to a table
-- of their own that is deleted with the account.

-- CreateTable
CREATE TABLE "subscription_cancellation_detail" (
    "cancellationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" VARCHAR(300) NOT NULL,

    CONSTRAINT "subscription_cancellation_detail_pkey" PRIMARY KEY ("cancellationId")
);

-- Keep the texts already written.
INSERT INTO "subscription_cancellation_detail" ("cancellationId", "userId", "text")
SELECT "id", "userId", "detail" FROM "subscription_cancellation" WHERE "detail" IS NOT NULL;

-- CreateIndex
CREATE INDEX "subscription_cancellation_detail_userId_idx" ON "subscription_cancellation_detail"("userId");

-- AddForeignKey
ALTER TABLE "subscription_cancellation_detail" ADD CONSTRAINT "subscription_cancellation_detail_cancellationId_fkey" FOREIGN KEY ("cancellationId") REFERENCES "subscription_cancellation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_cancellation_detail" ADD CONSTRAINT "subscription_cancellation_detail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- DropForeignKey
ALTER TABLE "subscription_cancellation" DROP CONSTRAINT "subscription_cancellation_userId_fkey";

-- DropIndex
DROP INDEX "subscription_cancellation_userId_idx";

-- AlterTable
ALTER TABLE "subscription_cancellation" DROP COLUMN "userId", DROP COLUMN "detail";
