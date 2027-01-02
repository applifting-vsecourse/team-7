CREATE TYPE "payment_method" AS ENUM ('card', 'bank', 'apple', 'google');
ALTER TABLE "subscription_payment" ADD COLUMN "method" "payment_method" NOT NULL DEFAULT 'card';
