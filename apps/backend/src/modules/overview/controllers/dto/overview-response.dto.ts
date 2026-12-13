import { ApiProperty } from "@nestjs/swagger";
import {
  CalendarEventDto,
  EventDogDto,
} from "@/modules/events/controllers/dto/events-response.dto";
import { LibraryItemRefDto } from "@/shared/http/dto/library-response.dto";

export class SatisfactionWeekDto {
  @ApiProperty()
  weekStart!: string;

  @ApiProperty()
  rating!: number;
}

export class SuccessWeekDto {
  @ApiProperty()
  weekStart!: string;

  @ApiProperty({ type: Number, nullable: true })
  successRate!: number | null;
}

export class OverviewStatsDto {
  @ApiProperty({ type: [SatisfactionWeekDto] })
  satisfactionHistory!: SatisfactionWeekDto[];

  @ApiProperty({ type: [SuccessWeekDto] })
  successHistory!: SuccessWeekDto[];

  @ApiProperty()
  trendsLocked!: boolean;

  @ApiProperty()
  weekStart!: string;

  @ApiProperty()
  weekEnd!: string;

  @ApiProperty()
  completedExercises!: number;

  @ApiProperty()
  plannedExercises!: number;

  @ApiProperty()
  streakDays!: number;

  @ApiProperty()
  trainingMinutes!: number;

  @ApiProperty({ type: Number, nullable: true })
  satisfaction!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  successRate!: number | null;
}

export class NeglectedDisciplineDto {
  @ApiProperty({ type: Date, nullable: true })
  lastTrainedAt!: Date | null;

  @ApiProperty({ type: EventDogDto })
  dog!: EventDogDto;

  @ApiProperty({ type: LibraryItemRefDto })
  discipline!: LibraryItemRefDto;
}

export class OverviewResponseDto {
  @ApiProperty()
  today!: string;

  @ApiProperty()
  tomorrow!: string;

  @ApiProperty({ type: OverviewStatsDto })
  stats!: OverviewStatsDto;

  @ApiProperty({ type: [CalendarEventDto] })
  events!: CalendarEventDto[];

  @ApiProperty({ type: [NeglectedDisciplineDto] })
  neglected!: NeglectedDisciplineDto[];
}
