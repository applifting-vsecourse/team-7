import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import type { EmailService } from "@/core/email/interfaces/email-service.interface";
import { receiptText } from "@/core/email/receipt-messages";
import { renderEmail } from "@/core/email/render";
import { PaymentReceipt } from "@/core/email/templates/payment-receipt";
import { PrismaService } from "@/core/prisma/prisma.service";
import { paymentDates } from "@/modules/users/domain/payment";
import { Config } from "@/shared/config/config.service";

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
      where: { sendReceiptAt: { lte: now }, user: { emailVerified: true } },
      include: { user: { select: { email: true } } },
      orderBy: { sendReceiptAt: "asc" },
      take: 50,
    });
    for (const payment of due) {
      const { id, paidAt, periodStart, periodEnd, sendReceiptAt } = payment;
      if (!paidAt || !sendReceiptAt) continue;
      const retryAt = new Date(Date.now() + 5 * 60_000);
      const claim = await this.prisma.subscriptionPayment.updateMany({
        where: { id, sendReceiptAt },
        data: { sendReceiptAt: retryAt },
      });
      if (!claim.count) continue;
      try {
        const language = payment.language === "en" ? "en" : "cs";
        const url = new URL("/subscription", this.config.frontendUrl);
        url.searchParams.set("lng", language);
        const html = await renderEmail(PaymentReceipt, {
          ...paymentDates(paidAt, periodStart, periodEnd),
          id,
          language,
          url: url.href,
          amountCzk: payment.amountCzk,
          billingPeriod: payment.billingPeriod,
          cardLast4: payment.cardLast4,
        });
        await this.email.sendEmail(
          payment.user.email,
          receiptText(language)("subject"),
          html,
        );
        await this.prisma.subscriptionPayment.updateMany({
          where: { id, sendReceiptAt: retryAt },
          data: { sendReceiptAt: null },
        });
      } catch (error) {
        this.logger.error("Could not send Plus receipt", error);
      }
    }
  }
}
