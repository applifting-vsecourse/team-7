import { ApiProperty } from "@nestjs/swagger";
import {
  CalendarEventDto,
  EventGoalDto,
} from "@/modules/events/controllers/dto/events-response.dto";
import { ExerciseStepDto } from "@/shared/http/dto/library-input.dto";

export class DogExerciseProfileDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  avatarVersion!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  archivedAt!: Date | null;
}

export class DogExerciseContextDto {
  @ApiProperty()
  assigned!: boolean;

  @ApiProperty({ enum: ["in_progress", "paused", "mastered"], nullable: true })
  status!: "in_progress" | "paused" | "mastered" | null;

  @ApiProperty({ enum: ["in_progress", "paused", "completed"], nullable: true })
  goalStatus!: "in_progress" | "paused" | "completed" | null;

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

export class DogExerciseDetailsDto {
  @ApiProperty({ type: DogExerciseProfileDto })
  dog!: DogExerciseProfileDto;

  @ApiProperty({ type: DogExerciseContextDto })
  exercise!: DogExerciseContextDto;

  @ApiProperty({ type: [CalendarEventDto] })
  events!: CalendarEventDto[];
}
