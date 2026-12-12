import { ApiProperty } from "@nestjs/swagger";
import type {
  DogDisciplineAssignment,
  DogDisciplineSelection,
  DogExerciseAssignment,
  DogGoalAssignment,
} from "@/modules/dogs/domain/dog-selection";
import {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/shared/domain/dog-training-status";
import {
  LibraryExerciseDto,
  LibraryGoalDto,
} from "@/shared/http/dto/library-response.dto";

export class DogDisciplineAssignmentDto implements DogDisciplineAssignment {
  @ApiProperty()
  dogId!: string;
  @ApiProperty()
  disciplineId!: string;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
}

export class DogExerciseAssignmentDto implements DogExerciseAssignment {
  @ApiProperty()
  dogId!: string;
  @ApiProperty()
  goalId!: string;
  @ApiProperty()
  exerciseId!: string;
  @ApiProperty({ type: LibraryExerciseDto })
  exercise!: LibraryExerciseDto;
  @ApiProperty({ enum: DogExerciseStatus })
  status!: DogExerciseStatus;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
}

export class DogGoalAssignmentDto implements DogGoalAssignment {
  @ApiProperty()
  dogId!: string;
  @ApiProperty()
  goalId!: string;
  @ApiProperty({ type: LibraryGoalDto })
  goal!: LibraryGoalDto;
  @ApiProperty({ enum: DogGoalStatus })
  status!: DogGoalStatus;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  completedAt!: Date | null;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
  @ApiProperty({ type: [DogExerciseAssignmentDto] })
  exercises!: DogExerciseAssignmentDto[];
}

export class DogDisciplineSelectionResponseDto implements DogDisciplineSelection {
  @ApiProperty({ type: [DogGoalAssignmentDto] })
  goals!: DogGoalAssignmentDto[];
}
