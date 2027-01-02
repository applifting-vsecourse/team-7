import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { PrismaService } from "@/core/prisma/prisma.service";
import { paymentPeriod } from "@/modules/users/domain/payment";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import { lockSubscription } from "@/shared/subscription/subscription-access";
import { recordPayment } from "./payments";

@Injectable()
export class SubscriptionRenewalsService {
  private readonly logger = new Logger(SubscriptionRenewalsService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron("0 * * * * *", { name: "mock-plus-renewals", waitForCompletion: true })
  async renewDue() {
    const now = new Date();
    const eligible = {
      cancelled: false,
      paymentFailed: false,
      renewalLanguage: { not: null },
    };
    const due = await this.prisma.subscription.findMany({
      where: { ...eligible, paidUntil: { lte: now } },
      select: { userId: true, paidUntil: true },
    });
    for (const { userId, paidUntil } of due) {
      if (!paidUntil) continue;
      try {
        await this.prisma.$transaction(async (tx) => {
          await lockSubscription(tx, userId);
          // Another worker, checkout or cancellation may have won the lock.
          const current = await tx.subscription.findFirst({
            where: { userId, ...eligible, paidUntil },
            select: {
              billingPeriod: true,
              cardLast4: true,
              renewalLanguage: true,
            },
          });
          if (!current?.renewalLanguage) return;
          const lastPaid = await tx.subscriptionPayment.findFirst({
            where: { userId, paidAt: { not: null } },
            orderBy: [{ paidAt: "desc" }, { id: "desc" }],
            select: { method: true },
          });
          const payment = paymentPeriod(paidUntil, current.billingPeriod);
          await recordPayment(
            tx,
            userId,
            payment,
            current.cardLast4,
            current.renewalLanguage,
            now,
            true,
            lastPaid?.method ?? "card",
          );
          await tx.subscription.update({
            where: { userId },
            data: { paidUntil: payment.periodEnd, activeDogId: null },
          });
          await recordAnalyticsEvent(tx, userId, "subscription_paid");
        });
      } catch (error) {
        this.logger.error("Could not renew mock Plus subscription", error);
      }
    }
  }
}
