import { Module } from "@nestjs/common";
import { MailModule } from "@/core/email/mail.module";
import { PrismaModule } from "@/core/prisma/prisma.module";
import { AuthModule } from "@/shared/auth/auth.module";
import { EmailChangeConfirmationController } from "./controllers/email-change-confirmation.controller";
import { EmailChangeController } from "./controllers/email-change.controller";
import { SubscriptionController } from "./controllers/subscription.controller";
import { UserSettingsController } from "./controllers/user-settings.controller";
import { PaymentReceiptsService } from "./services/payment-receipts.service";
import { SubscriptionRenewalsService } from "./services/subscription-renewals.service";
import { SubscriptionService } from "./services/subscription.service";
import { UserSettingsService } from "./services/user-settings.service";

@Module({
  imports: [PrismaModule, AuthModule, MailModule],
  controllers: [
    SubscriptionController,
    UserSettingsController,
    EmailChangeController,
    EmailChangeConfirmationController,
  ],
  providers: [
    UserSettingsService,
    SubscriptionService,
    PaymentReceiptsService,
    SubscriptionRenewalsService,
  ],
})
export class UsersModule {}
