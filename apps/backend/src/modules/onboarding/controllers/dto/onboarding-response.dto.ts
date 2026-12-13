import { ApiProperty } from "@nestjs/swagger";

export class OnboardingResponseDto {
  @ApiProperty()
  hasDog!: boolean;

  @ApiProperty()
  hasDiscipline!: boolean;

  @ApiProperty()
  hasWeekPlan!: boolean;

  @ApiProperty({ type: String, nullable: true })
  dogId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  disciplineId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  eventId!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  eventStartsAt!: Date | null;

  @ApiProperty()
  hasGoal!: boolean;

  @ApiProperty()
  hasExercise!: boolean;

  @ApiProperty({ enum: ["completed", "pending", "active", "dismissed"] })
  status!: "completed" | "pending" | "active" | "dismissed";

  @ApiProperty({ type: String, nullable: true })
  step!: string | null;

  @ApiProperty()
  cardHidden!: boolean;
}

export class OnboardingPreferenceDto {
  @ApiProperty({ enum: ["completed", "pending", "active", "dismissed"] })
  status!: "completed" | "pending" | "active" | "dismissed";

  @ApiProperty({ type: String, nullable: true })
  step!: string | null;

  @ApiProperty()
  cardHidden!: boolean;
}
