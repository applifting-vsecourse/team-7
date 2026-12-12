import { ApiProperty } from "@nestjs/swagger";
import { ApiPropertyOptional } from "@nestjs/swagger";
import type {
  DogDetails,
  DogDisciplineProgress,
  DogProfile,
  LockedDog,
} from "@/modules/dogs/domain/dog-details";

export class DogSummaryDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  avatarVersion!: string | null;
}

export class DogDetailsDto extends DogSummaryDto implements DogDetails {
  @ApiProperty({ type: String, nullable: true })
  breed!: string | null;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  birthDate!: Date | null;
  @ApiProperty()
  userId!: string;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  archivedAt!: Date | null;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
  @ApiProperty({ type: String, format: "date-time" })
  updatedAt!: Date;
}

export class LockedDogDto extends DogSummaryDto implements LockedDog {
  @ApiProperty({ enum: [true] })
  locked!: true;
  @ApiPropertyOptional({ type: String, format: "date-time", nullable: true })
  archivedAt?: Date | null;
}

export class DogExerciseTrainingDto {
  @ApiProperty()
  exerciseId!: string;
  @ApiProperty({ type: String, format: "date-time" })
  lastTrainingAt!: Date;
}

export class DogDisciplineProgressDto implements DogDisciplineProgress {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  description!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  averageRating!: number | null;
  @ApiProperty({ type: Number, nullable: true })
  averageSuccessRate!: number | null;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  lastTrainingAt!: Date | null;
  @ApiProperty({ type: [DogExerciseTrainingDto] })
  exerciseTraining!: DogExerciseTrainingDto[];
  @ApiProperty()
  goalCount!: number;
  @ApiProperty()
  completedGoalCount!: number;
  @ApiProperty()
  exerciseCount!: number;
}

export class DogProfileDto extends DogDetailsDto implements DogProfile {
  @ApiProperty({ type: [DogDisciplineProgressDto] })
  disciplines!: DogDisciplineProgressDto[];
}
