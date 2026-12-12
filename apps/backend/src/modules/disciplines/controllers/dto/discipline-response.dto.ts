import { ApiProperty } from "@nestjs/swagger";
import type {
  DisciplineDetail,
  DisciplineSummary,
  DisciplineDog,
  ExerciseDetail,
  GoalDetail,
} from "@/modules/disciplines/domain/discipline-details";
import { ExerciseStepDto } from "@/shared/http/dto/library-input.dto";
import { LibraryDisciplineBaseDto } from "@/shared/http/dto/library-response.dto";

export class DisciplineDogRefDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
}

export class DisciplineDogDto
  extends DisciplineDogRefDto
  implements DisciplineDog
{
  @ApiProperty()
  goalCount!: number;
  @ApiProperty()
  completedGoalCount!: number;
  @ApiProperty()
  exerciseCount!: number;
}

export class DisciplineSummaryDto
  extends LibraryDisciplineBaseDto
  implements DisciplineSummary
{
  @ApiProperty()
  goalCount!: number;
  @ApiProperty()
  exerciseCount!: number;
  @ApiProperty({ type: [DisciplineDogRefDto] })
  dogs!: DisciplineDogRefDto[];
}

export class DisciplineExerciseDto implements ExerciseDetail {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  procedure!: string | null;
  @ApiProperty({ type: [ExerciseStepDto] })
  steps!: unknown;
  @ApiProperty()
  dogCount!: number;
}

export class DisciplineGoalDto implements GoalDetail {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty({ type: String, nullable: true })
  criterion!: string | null;
  @ApiProperty({ type: [DisciplineExerciseDto] })
  exercises!: DisciplineExerciseDto[];
  @ApiProperty({ type: [DisciplineDogRefDto] })
  dogs!: DisciplineDogRefDto[];
  @ApiProperty()
  dogCount!: number;
}

export class DisciplineDetailDto
  extends LibraryDisciplineBaseDto
  implements DisciplineDetail
{
  @ApiProperty({ type: [DisciplineGoalDto] })
  goals!: DisciplineGoalDto[];
  @ApiProperty({ type: [DisciplineDogDto] })
  dogs!: DisciplineDogDto[];
  @ApiProperty()
  dogCount!: number;
}
