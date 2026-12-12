import { ApiProperty } from "@nestjs/swagger";
import type {
  DogShare,
  DogShareState,
  SharedDiscipline,
  SharedDog,
  SharedExercise,
  SharedExerciseDetail,
  SharedExerciseInfo,
  SharedGoal,
  SharedLastTraining,
  SharedTraining,
} from "@/modules/sharing/domain/shared-dog";
import {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/shared/domain/dog-training-status";

// Swagger for the shapes in domain/shared-dog.ts; `implements` keeps the two
// in step.

// ---- Owner's link ----

export class DogShareDto implements DogShare {
  @ApiProperty({ description: "Opaque token of the public link /s/:token" })
  token!: string;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
}

export class DogShareStateDto implements DogShareState {
  @ApiProperty({ type: DogShareDto, nullable: true })
  share!: DogShareDto | null;
}

// ---- Public summary: GET shared/:token ----

export class SharedLastTrainingDto implements SharedLastTraining {
  @ApiProperty({ type: String, format: "date-time" })
  completedAt!: Date;
  @ApiProperty({ type: Number, nullable: true })
  rating!: number | null;
  @ApiProperty({ type: Number, nullable: true })
  successfulAttempts!: number | null;
  @ApiProperty({ type: Number, nullable: true })
  totalAttempts!: number | null;
  @ApiProperty({ type: String, nullable: true })
  note!: string | null;
}

export class SharedExerciseDto implements SharedExercise {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ enum: DogExerciseStatus })
  status!: DogExerciseStatus;
  @ApiProperty({ type: SharedLastTrainingDto, nullable: true })
  lastTraining!: SharedLastTrainingDto | null;
}

export class SharedGoalDto implements SharedGoal {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ enum: DogGoalStatus })
  status!: DogGoalStatus;
  @ApiProperty({ type: [SharedExerciseDto] })
  exercises!: SharedExerciseDto[];
}

export class SharedDisciplineDto implements SharedDiscipline {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty()
  goalCount!: number;
  @ApiProperty()
  completedGoalCount!: number;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: "Average rating over the last 30 days",
  })
  averageRating!: number | null;
  @ApiProperty({ type: [SharedGoalDto] })
  goals!: SharedGoalDto[];
}

export class SharedViewerDto {
  @ApiProperty({ description: "The signed-in viewer owns the shared dog" })
  isOwner!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: "The dog's ID, only for its owner",
  })
  dogId!: string | null;
}

export class SharedHandlerDto {
  @ApiProperty()
  name!: string;
}

export class SharedDogProfileDto {
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  breed!: string | null;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  birthDate!: Date | null;
  @ApiProperty({ type: String, nullable: true })
  avatarVersion!: string | null;
}

export class SharedStatsDto {
  @ApiProperty()
  disciplineCount!: number;
  @ApiProperty()
  goalCount!: number;
  @ApiProperty()
  completedGoalCount!: number;
  @ApiProperty({ type: Number, nullable: true })
  averageRating!: number | null;
}

export class SharedDogDto implements SharedDog {
  @ApiProperty({ type: SharedViewerDto })
  viewer!: SharedViewerDto;
  @ApiProperty({ type: SharedHandlerDto })
  handler!: SharedHandlerDto;
  @ApiProperty({ type: SharedDogProfileDto })
  dog!: SharedDogProfileDto;
  @ApiProperty({ type: SharedStatsDto })
  stats!: SharedStatsDto;
  @ApiProperty({ type: [SharedDisciplineDto] })
  disciplines!: SharedDisciplineDto[];
}

// ---- Public exercise: GET shared/:token/exercises/:exerciseId ----
// Same shape as the owner's exercise detail, so the read-only page reuses
// its components; videos are never included.

export class SharedStepDto {
  @ApiProperty({ format: "uuid" })
  id!: string;
  @ApiProperty()
  text!: string;
}

export class SharedNamedDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
}

export class SharedExerciseGoalDto extends SharedNamedDto {
  @ApiProperty({ type: SharedNamedDto })
  discipline!: SharedNamedDto;
}

export class SharedExerciseInfoDto implements SharedExerciseInfo {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  procedure!: string | null;
  @ApiProperty({ type: [SharedStepDto] })
  steps!: SharedStepDto[];
  @ApiProperty({ type: SharedExerciseGoalDto })
  goal!: SharedExerciseGoalDto;
}

export class SharedExerciseDetailExerciseDto extends SharedExerciseInfoDto {
  @ApiProperty()
  assigned!: boolean;
  @ApiProperty({ enum: DogExerciseStatus })
  status!: DogExerciseStatus;
  @ApiProperty({ enum: DogGoalStatus })
  goalStatus!: DogGoalStatus;
}

export class SharedEventDogDto extends SharedNamedDto {
  @ApiProperty({ type: String, nullable: true })
  avatarVersion!: string | null;
}

export class SharedDetailDogDto extends SharedEventDogDto {
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  archivedAt!: Date | null;
}

export class SharedTrainingDto implements SharedTraining {
  @ApiProperty()
  id!: string;
  @ApiProperty({ enum: ["exercise"] })
  kind!: "exercise";
  @ApiProperty()
  dogId!: string;
  @ApiProperty()
  exerciseId!: string;
  @ApiProperty({ type: String, format: "date-time" })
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
  @ApiProperty({ type: String, format: "date-time" })
  completedAt!: Date;
  @ApiProperty({ type: SharedEventDogDto })
  dog!: SharedEventDogDto;
  @ApiProperty({ type: SharedExerciseInfoDto })
  exercise!: SharedExerciseInfoDto;
  @ApiProperty()
  paused!: boolean;
  @ApiProperty({ enum: [false], description: "Videos are never shared" })
  hasVideo!: false;
}

export class SharedExerciseDetailDto implements SharedExerciseDetail {
  @ApiProperty({ type: SharedDetailDogDto })
  dog!: SharedDetailDogDto;
  @ApiProperty({ type: SharedExerciseDetailExerciseDto })
  exercise!: SharedExerciseDetailExerciseDto;
  @ApiProperty({ type: [SharedTrainingDto] })
  events!: SharedTrainingDto[];
}
