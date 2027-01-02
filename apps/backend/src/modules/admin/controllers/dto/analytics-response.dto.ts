import { ApiProperty } from "@nestjs/swagger";
import { CancellationReason } from "@/generated/prisma/enums";
import { type Feature, features } from "@/modules/admin/domain/feature-usage";
import { analyticsEventTypes } from "@/shared/analytics/analytics-events";

const eventTypes = analyticsEventTypes;

export class WeeklyActivityDto {
  @ApiProperty({ example: "2026-11-02", description: "Monday of the week" })
  weekStart!: string;

  @ApiProperty()
  activeUsers!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "Active again the following week; null until it ends",
  })
  retainedNextWeek!: number | null;

  @ApiProperty({ type: Number, nullable: true, minimum: 0, maximum: 1 })
  retention!: number | null;
}

export class FeatureUsageDto {
  @ApiProperty({ enum: Object.keys(features) })
  feature!: Feature;

  @ApiProperty({ description: "Users who used the feature in the period" })
  users!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "users / actingUsers; null when nobody acted",
  })
  share!: number | null;
}

export class NewUserFunnelDto {
  @ApiProperty({ description: "Users who registered in the period" })
  registered!: number;

  @ApiProperty()
  addedDog!: number;

  @ApiProperty()
  scheduledExercise!: number;

  @ApiProperty()
  savedResult!: number;
}

class RevenueMonthDto {
  @ApiProperty({ example: "2026-11" }) month!: string;
  @ApiProperty() amountCzk!: number;
}
class ReasonCountDto {
  @ApiProperty({ enum: CancellationReason, nullable: true })
  reason!: CancellationReason | null;
  @ApiProperty() count!: number;
}
class SharedPageCountsDto {
  @ApiProperty() opened!: number;
  @ApiProperty() clicked!: number;
  @ApiProperty() registered!: number;
}
class RevenueDto {
  @ApiProperty({ type: [RevenueMonthDto] }) months!: RevenueMonthDto[];
  @ApiProperty() yearly!: number;
  @ApiProperty() monthly!: number;
  @ApiProperty({ type: Number, nullable: true }) yearlyShare!: number | null;
  @ApiProperty({ type: Number, nullable: true }) monthlyShare!: number | null;
  @ApiProperty({ type: [ReasonCountDto] }) reasons!: ReasonCountDto[];
  @ApiProperty({ type: SharedPageCountsDto }) shared!: SharedPageCountsDto;
}

export class ProductAnalyticsDto {
  @ApiProperty({ type: RevenueDto }) revenue!: RevenueDto;

  @ApiProperty({ example: "2026-11-01" })
  from!: string;

  @ApiProperty({ example: "2026-11-30" })
  to!: string;

  @ApiProperty({ description: "Users who saved a training result" })
  activeUsers!: number;

  @ApiProperty({ type: [WeeklyActivityDto] })
  weeks!: WeeklyActivityDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "Null when it cannot be computed",
  })
  retention!: number | null;

  @ApiProperty()
  trials!: number;

  @ApiProperty()
  convertedTrials!: number;

  @ApiProperty({ type: Number, nullable: true })
  trialConversion!: number | null;

  @ApiProperty()
  cancellations!: number;

  @ApiProperty({ description: "Users with any recorded action in the period" })
  actingUsers!: number;

  @ApiProperty({ type: [FeatureUsageDto], description: "Most used first" })
  features!: FeatureUsageDto[];

  @ApiProperty({ type: NewUserFunnelDto })
  funnel!: NewUserFunnelDto;
}

export class AnalyticsEventDto {
  @ApiProperty({ enum: eventTypes })
  type!: (typeof eventTypes)[number];

  @ApiProperty({ format: "date-time" })
  occurredAt!: string;
}

export class AnalyticsEventsDto {
  @ApiProperty({ description: "Events in the period" })
  total!: number;

  @ApiProperty({
    type: "object",
    additionalProperties: { type: "number" },
    description: "Count per event type in the period",
  })
  counts!: Partial<Record<(typeof eventTypes)[number], number>>;

  @ApiProperty({
    type: [AnalyticsEventDto],
    description: "The latest 20, newest first",
  })
  events!: AnalyticsEventDto[];
}
