-- Existing accounts are grandfathered: do not invent historical consent.
ALTER TABLE "user" ADD COLUMN "consentedAt" TIMESTAMP(3),
                   ADD COLUMN "consentVersion" TEXT;
ALTER TABLE "user" ADD CONSTRAINT "user_consent_record_check"
  CHECK (("consentedAt" IS NULL) = ("consentVersion" IS NULL));
