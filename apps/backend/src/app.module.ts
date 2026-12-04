import { ConfigModule } from "@applifting-io/nestjs-decorated-config";
import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { AdminModule } from "./modules/admin/admin.module";
import { CatalogModule } from "./modules/catalog/catalog.module";
import { DisciplinesModule } from "./modules/disciplines/disciplines.module";
import { DogsModule } from "./modules/dogs/dogs.module";
import { EventsModule } from "./modules/events/events.module";
import { OnboardingModule } from "./modules/onboarding/onboarding.module";
import { OverviewModule } from "./modules/overview/overview.module";
import { RemindersModule } from "./modules/reminders/reminders.module";
import { SharingModule } from "./modules/sharing/sharing.module";
import { UsersModule } from "./modules/users/users.module";
import { VideosModule } from "./modules/videos/videos.module";
import { WelcomeModule } from "./modules/welcome/welcome.module";
import { AuthModule } from "./shared/auth/auth.module";
import { Config } from "./shared/config/config.service";

const imports = [
  ScheduleModule.forRoot(),
  EventsModule,
  ConfigModule.forRootAsync(Config, { validate: true }),
  AuthModule,
  AdminModule,
  CatalogModule,
  DisciplinesModule,
  DogsModule,
  OnboardingModule,
  OverviewModule,
  RemindersModule,
  SharingModule,
  UsersModule,
  WelcomeModule,
  VideosModule,
];

@Module({
  imports,
})
export class AppModule {}
