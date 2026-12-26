ALTER TABLE "subscription" ADD COLUMN "graceEndsAt" TIMESTAMP(3);
ALTER TABLE "subscription_payment" ADD COLUMN "sendNoticeAt" TIMESTAMP(3),
  ADD CONSTRAINT "subscription_payment_notice_unpaid" CHECK ("paidAt" IS NULL OR "sendNoticeAt" IS NULL);
CREATE INDEX "subscription_payment_sendNoticeAt_idx" ON "subscription_payment"("sendNoticeAt");
