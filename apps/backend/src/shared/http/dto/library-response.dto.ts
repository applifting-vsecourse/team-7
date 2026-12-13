import { ApiProperty } from "@nestjs/swagger";
import type {
  LibraryDiscipline,
  LibraryGoal,
  LibraryExercise,
} from "@/shared/domain/library";
import { ExerciseStepDto } from "./library-input.dto";

export class LibraryItemRefDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
}

export class LibraryDisciplineBaseDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  description!: string | null;
  @ApiProperty({ type: String, nullable: true })
  category!: string | null;
  @ApiProperty({ type: String, nullable: true })
  catalogKey!: string | null;
}

export class LibraryDisciplineDto
  extends LibraryDisciplineBaseDto
  implements LibraryDiscipline
{
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
  @ApiProperty({ type: String, format: "date-time" })
  updatedAt!: Date;
}

export class LibraryGoalDto implements LibraryGoal {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  criterion!: string | null;
  @ApiProperty()
  disciplineId!: string;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
  @ApiProperty({ type: String, format: "date-time" })
  updatedAt!: Date;
}

export class LibraryExerciseDto implements LibraryExercise {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  procedure!: string | null;
  @ApiProperty({ type: [ExerciseStepDto] })
  steps!: unknown;
  @ApiProperty()
  goalId!: string;
  @ApiProperty()
  position!: number;
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;
  @ApiProperty({ type: String, format: "date-time" })
  updatedAt!: Date;
}
