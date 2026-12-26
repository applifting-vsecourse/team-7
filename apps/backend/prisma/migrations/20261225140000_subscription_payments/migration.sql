ALTER TABLE "subscription" ADD COLUMN "renewalLanguage" TEXT;
CREATE INDEX "subscription_paidUntil_idx" ON "subscription"("paidUntil");

CREATE TABLE "subscription_payment" (
  "id" SERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "attemptedAt" TIMESTAMP(3) NOT NULL,
  "paidAt" TIMESTAMP(3),
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "billingPeriod" "billing_period" NOT NULL,
  "amountCzk" INTEGER NOT NULL CHECK ("amountCzk" > 0),
  "cardLast4" TEXT NOT NULL,
  "language" TEXT NOT NULL CHECK ("language" IN ('cs', 'en')),
  "sendReceiptAt" TIMESTAMP(3),
  CHECK ("periodStart" < "periodEnd"),
  CHECK ("paidAt" IS NOT NULL OR "sendReceiptAt" IS NULL)
);
CREATE UNIQUE INDEX "subscription_payment_userId_periodStart_key" ON "subscription_payment"("userId", "periodStart");
CREATE INDEX "subscription_payment_userId_attemptedAt_id_idx" ON "subscription_payment"("userId", "attemptedAt", "id");
CREATE INDEX "subscription_payment_sendReceiptAt_idx" ON "subscription_payment"("sendReceiptAt");
