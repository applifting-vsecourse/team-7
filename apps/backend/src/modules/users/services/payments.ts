import type { PaymentMethod, Prisma } from "@/generated/prisma/client";
import type { paymentPeriod } from "@/modules/users/domain/payment";

// The caller holds the account lock. Never overwrite a settled period.
export async function recordPayment(
  tx: Prisma.TransactionClient,
  userId: string,
  period: ReturnType<typeof paymentPeriod>,
  cardLast4: string,
  language: string,
  now: Date,
  paid: boolean,
  method: PaymentMethod = "card",
) {
  const settlement = paid
    ? { paidAt: now, sendReceiptAt: now, sendNoticeAt: null }
    : { sendNoticeAt: period.periodStart };
  await tx.subscriptionPayment.upsert({
    where: {
      userId_periodStart: { userId, periodStart: period.periodStart },
      paidAt: null,
    },
    create: {
      userId,
      ...period,
      method,
      cardLast4,
      language,
      attemptedAt: now,
      ...settlement,
    },
    update: paid
      ? { ...period, method, cardLast4, language, ...settlement }
      : {},
  });
}
