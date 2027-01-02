import type { PaymentMethod, Prisma } from "@/generated/prisma/client";
import type { paymentPeriod } from "@/modules/users/domain/payment";
import { analyticsActor } from "@/shared/analytics/analytics-events";

// The caller holds the account lock. Never overwrite a settled period.
export async function recordPayment(
  tx: Prisma.TransactionClient,
  userId: string,
  period: ReturnType<typeof paymentPeriod>,
  cardLast4: string,
  language: string,
  now: Date,
  paid: boolean,
  method: PaymentMethod,
) {
  const settlement = paid
    ? { paidAt: now, sendReceiptAt: now, sendNoticeAt: null }
    : { sendNoticeAt: period.periodStart };
  const { id } = await tx.subscriptionPayment.upsert({
    select: { id: true },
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
  // Same fields as the historical settlement backfill in 20270101120000.
  if (paid)
    await tx.revenueEvent.create({
      data: {
        paymentId: id,
        paidAt: now,
        actorHash: analyticsActor(userId),
        amountCzk: period.amountCzk,
        billingPeriod: period.billingPeriod,
      },
    });
}
