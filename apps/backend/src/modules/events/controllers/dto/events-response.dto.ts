import { ApiProperty } from "@nestjs/swagger";
import { ExerciseStepDto } from "@/shared/http/dto/library-input.dto";
import { LibraryItemRefDto } from "@/shared/http/dto/library-response.dto";

export class EventDogDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  avatarVersion!: string | null;
}

export class EventGoalDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  id!: string;

  @ApiProperty({ type: LibraryItemRefDto })
  discipline!: LibraryItemRefDto;
}

export class EventExerciseDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  id!: string;

  @ApiProperty({ type: EventGoalDto })
  goal!: EventGoalDto;

  @ApiProperty({ type: String, nullable: true })
  procedure!: string | null;

  @ApiProperty({ type: [ExerciseStepDto] })
  steps!: unknown;
}

export class EventSeriesDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  dogId!: string;

  @ApiProperty({ type: [Number] })
  days!: number[];

  @ApiProperty({ enum: ["weeks", "date"] })
  endType!: "weeks" | "date";

  @ApiProperty()
  weeks!: number;

  @ApiProperty()
  until!: string;

  @ApiProperty()
  timeZone!: string;

  @ApiProperty()
  time!: string;

  @ApiProperty()
  durationMinutes!: number;

  @ApiProperty({ type: Date })
  startsAt!: Date;
}

export class CalendarEventDto {
  @ApiProperty({ type: EventDogDto })
  dog!: EventDogDto;

  @ApiProperty({ type: EventExerciseDto, nullable: true })
  exercise!: EventExerciseDto | null;

  @ApiProperty()
  id!: string;

  @ApiProperty({ type: Date })
  createdAt!: Date;

  @ApiProperty()
  dogId!: string;

  @ApiProperty({ type: String, nullable: true })
  exerciseId!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  completedAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  seriesId!: string | null;

  @ApiProperty({ enum: ["exercise", "lesson"] })
  kind!: "exercise" | "lesson";

  @ApiProperty({ type: Date })
  startsAt!: Date;

  @ApiProperty()
  durationMinutes!: number;

  @ApiProperty({ type: Number, nullable: true })
  rating!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  successfulAttempts!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  totalAttempts!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  elapsedSeconds!: number | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ type: EventSeriesDto, nullable: true })
  series!: EventSeriesDto | null;

  @ApiProperty()
  seriesRemainingCount!: number;

  @ApiProperty({ type: String, nullable: true })
  seriesLastAt!: string | null;

  @ApiProperty()
  hasVideo!: boolean;

  @ApiProperty()
  paused!: boolean;
}

export class PlanningExerciseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ["in_progress", "paused", "mastered"] })
  status!: "in_progress" | "paused" | "mastered";

  @ApiProperty()
  goalId!: string;

  @ApiProperty()
  goalName!: string;

  @ApiProperty({ enum: ["in_progress", "paused", "completed"] })
  goalStatus!: "in_progress" | "paused" | "completed";

  @ApiProperty()
  disciplineId!: string;

  @ApiProperty()
  disciplineName!: string;
}

export class ScheduledCountDto {
  @ApiProperty()
  count!: number;
}

export class ScheduledLessonDto {
  @ApiProperty()
  id!: string;
}

export class SessionResultDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: Date })
  createdAt!: Date;

  @ApiProperty()
  dogId!: string;

  @ApiProperty({ type: String, nullable: true })
  exerciseId!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  completedAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  seriesId!: string | null;

  @ApiProperty({ enum: ["exercise", "lesson"] })
  kind!: "exercise" | "lesson";

  @ApiProperty({ type: Date })
  startsAt!: Date;

  @ApiProperty()
  durationMinutes!: number;

  @ApiProperty({ type: Number, nullable: true })
  rating!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  successfulAttempts!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  totalAttempts!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  elapsedSeconds!: number | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;
}

export class EventUndoResponseDto {
  @ApiProperty()
  token!: string;

  @ApiProperty()
  count!: number;
}

export class EventRestorationDto {
  @ApiProperty()
  restored!: boolean;
}
