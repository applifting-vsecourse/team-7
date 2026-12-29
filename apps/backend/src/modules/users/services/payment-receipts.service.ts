import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import type { EmailService } from "@/core/email/interfaces/email-service.interface";
import type { PaymentStatus } from "@/core/email/payment-content";
import { receiptText } from "@/core/email/receipt-messages";
import { renderEmail } from "@/core/email/render";
import { PaymentReceipt } from "@/core/email/templates/payment-receipt";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { SubscriptionPayment } from "@/generated/prisma/client";
import { paymentDates } from "@/modules/users/domain/payment";
import { renewalNotice } from "@/modules/users/domain/renewal-schedule";
import { Config } from "@/shared/config/config.service";
import { hasPlus } from "@/shared/subscription/subscription-access";
import { FREE_DOG_LIMIT } from "@/shared/subscription/subscription.constants";

@Injectable()
export class PaymentReceiptsService {
  private readonly logger = new Logger(PaymentReceiptsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject("EmailService") private readonly email: EmailService,
    private readonly config: Config,
  ) {}

  // The payment itself is the durable queue. Delivery never blocks checkout,
  // and a failed send or interrupted process leaves the receipt due for retry.
  @Cron("*/10 * * * * *", {
    name: "plus-payment-receipts",
    waitForCompletion: true,
  })
  async sendDue() {
    const now = new Date();
    const due = await this.prisma.subscriptionPayment.findMany({
      where: {
        OR: [{ sendReceiptAt: { lte: now } }, { sendNoticeAt: { lte: now } }],
        user: { emailVerified: true },
      },
      include: { user: { select: { email: true } } },
      orderBy: { attemptedAt: "asc" },
      take: 50,
    });
    for (const payment of due) {
      try {
        if (!payment.paidAt) {
          await this.sendNotice(payment);
          continue;
        }
        const { id, sendReceiptAt, paidAt, periodStart, periodEnd } = payment;
        if (!sendReceiptAt) continue;
        const retryAt = new Date(Date.now() + 5 * 60_000);
        const claim = await this.prisma.subscriptionPayment.updateMany({
          where: { id, sendReceiptAt },
          data: { sendReceiptAt: retryAt },
        });
        if (!claim.count) continue;
        const { date } = paymentDates(paidAt, periodStart, periodEnd);
        await this.send(payment, payment.user.email, {
          kind: "paid",
          date,
          id,
        });
        await this.prisma.subscriptionPayment.updateMany({
          where: { id, sendReceiptAt: retryAt },
          data: { sendReceiptAt: null },
        });
      } catch (error) {
        this.logger.error("Could not send Plus payment email", error);
      }
    }
  }

  private async sendNotice(payment: SubscriptionPayment) {
    const { id, periodStart, sendNoticeAt } = payment;
    if (!sendNoticeAt) return;
    const lease = new Date(Date.now() + 5 * 60_000);
    const claim = await this.prisma.subscriptionPayment.updateMany({
      where: { id, paidAt: null, sendNoticeAt },
      data: { sendNoticeAt: lease },
    });
    if (!claim.count) return;
    // Checkout clears the notice in the same write that settles the period.
    // Recheck the account too, as cancellation and changing cards can resolve a failure.
    const where = { id, paidAt: null, sendNoticeAt: lease };
    const current = await this.prisma.subscriptionPayment.findFirst({
      where: {
        ...where,
        user: {
          emailVerified: true,
          subscription: {
            paymentFailed: true,
            cancelled: false,
            paidUntil: periodStart,
          },
        },
      },
      select: {
        user: {
          select: {
            email: true,
            subscription: true,
            _count: { select: { dogs: { where: { archivedAt: null } } } },
          },
        },
      },
    });
    let next: Date | null = null;
    if (current?.user.subscription) {
      const now = new Date();
      const notice = renewalNotice(periodStart, now);
      next = notice.next;
      const plus = hasPlus(current.user.subscription, now);
      if (notice.kind === "ended" && !plus) {
        await this.send(payment, current.user.email, {
          ...notice,
          dogs: current.user._count.dogs,
          limit: FREE_DOG_LIMIT,
        });
      } else if (
        plus &&
        (notice.kind === "failed" || notice.kind === "reminder")
      ) {
        await this.send(payment, current.user.email, notice);
      }
    }
    await this.prisma.subscriptionPayment.updateMany({
      where,
      data: { sendNoticeAt: next },
    });
  }

  private async send(
    payment: SubscriptionPayment,
    email: string,
    status: PaymentStatus,
  ) {
    const language = payment.language === "en" ? "en" : "cs";
    const url = new URL("/subscription", this.config.frontendUrl);
    url.searchParams.set("lng", language);
    const html = await renderEmail(PaymentReceipt, {
      ...paymentDates(
        payment.paidAt ?? payment.attemptedAt,
        payment.periodStart,
        payment.periodEnd,
      ),
      status,
      language,
      url: url.href,
      amountCzk: payment.amountCzk,
      billingPeriod: payment.billingPeriod,
      method: payment.method,
      cardLast4: payment.cardLast4,
    });
    await this.email.sendEmail(
      email,
      receiptText(language)(status.kind === "paid" ? "subject" : status.kind),
      html,
    );
  }
}
