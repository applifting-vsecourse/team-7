import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { PaymentMethod } from "@/generated/prisma/enums";
import {
  CANCELLATION_DETAIL_MAX,
  cancellationReasons,
  subscriptionActions,
  subscriptionStatuses,
  type CancellationReason,
  type SubscriptionStatus,
  type SubscriptionAction,
} from "@/modules/users/domain/subscription";

export class SubscriptionActionDto {
  @ApiProperty({
    enum: subscriptionActions,
    description: "Simulated billing action; never charges a card",
  })
  @IsIn(subscriptionActions)
  action!: SubscriptionAction;
  @ApiProperty({ required: false, enum: ["yearly", "monthly"] })
  @IsOptional()
  @IsIn(["yearly", "monthly"])
  billingPeriod?: "yearly" | "monthly";
  @ApiProperty({ required: false, enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;
  @ApiProperty({
    required: false,
    enum: cancellationReasons,
    description:
      "Why Plus is cancelled; only with action cancel, never required",
  })
  @IsOptional()
  @IsIn(cancellationReasons)
  cancelReason?: CancellationReason;
  @ApiProperty({
    required: false,
    maxLength: CANCELLATION_DETAIL_MAX,
    description: "Free text for the missing_feature and other reasons",
  })
  @IsOptional()
  @IsString()
  @MaxLength(CANCELLATION_DETAIL_MAX)
  cancelDetail?: string;
}

export class ActiveDogDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  dogId!: string;
}

export class SubscriptionDto {
  @ApiProperty({ enum: subscriptionStatuses })
  status!: SubscriptionStatus;
  @ApiProperty({ nullable: true, type: String })
  trialEndsAt!: Date | null;
  @ApiProperty({ nullable: true, type: String })
  paidUntil!: Date | null;
  @ApiProperty()
  trialUsed!: boolean;
  @ApiProperty({ nullable: true, type: String })
  retryAt!: Date | null;
  @ApiProperty({ nullable: true, type: String })
  graceEndsAt!: Date | null;
  @ApiProperty()
  cardLast4!: string;
  @ApiProperty()
  dogs!: number;
  @ApiProperty()
  freeDogLimit!: number;
  @ApiProperty({ description: "Non-archived dogs allowed on the current plan" })
  dogLimit!: number;
  @ApiProperty({ description: "Non-archived dogs allowed with Plus" })
  plusDogLimit!: number;
  @ApiProperty({ description: "In-progress goals" })
  goals!: number;
  @ApiProperty({
    nullable: true,
    type: Number,
    description: "In-progress goal limit; null when unlimited",
  })
  goalLimit!: number | null;
  @ApiProperty({
    description:
      "Goals in progress this request paused: Free over the goal limit pauses all of them",
  })
  pausedGoals!: number;
  @ApiProperty()
  isPlus!: boolean;
  @ApiProperty()
  needsDogChoice!: boolean;
  @ApiProperty({ nullable: true, type: String })
  activeDogId!: string | null;
  @ApiProperty({ enum: ["yearly", "monthly"] })
  billingPeriod!: "yearly" | "monthly";
}

export class DogChoiceDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ nullable: true, type: String })
  breed!: string | null;
  @ApiProperty({ nullable: true, type: String })
  avatarVersion!: string | null;
  @ApiProperty()
  unfinishedGoals!: number;
}

export class PaymentDto {
  @ApiProperty()
  id!: number;
  @ApiProperty({ format: "date" })
  date!: string;
  @ApiProperty({ format: "date" })
  from!: string;
  @ApiProperty({ format: "date" })
  through!: string;
  @ApiProperty({ enum: ["monthly", "yearly"] })
  billingPeriod!: "monthly" | "yearly";
  @ApiProperty()
  amountCzk!: number;
  @ApiProperty()
  paid!: boolean;
}
