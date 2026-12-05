import { Module } from "@nestjs/common";
import { PrismaModule } from "@/core/prisma/prisma.module";
import { AuthModule } from "@/shared/auth/auth.module";
import { AdminAnalyticsController } from "./controllers/admin-analytics.controller";
import { ProductAnalyticsService } from "./services/product-analytics.service";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdminAnalyticsController],
  providers: [ProductAnalyticsService],
})
export class AdminModule {}
