import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsTimeZone,
  Matches,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

export class ScheduledExerciseInputDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  exerciseId!: string;

  @ApiProperty({ format: "date-time" })
  @IsDateString({ strict: true })
  startsAt!: string;

  @ApiProperty({ minimum: 1, maximum: 1440 })
  @IsInt()
  @Min(1)
  @Max(1440)
  durationMinutes!: number;
}
export class LessonInputDto {
  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  dogId!: string;

  @ApiProperty({ format: "date-time" })
  @IsDateString({ strict: true })
  startsAt!: string;

  @ApiProperty({ minimum: 1, maximum: 1440 })
  @IsInt()
  @Min(1)
  @Max(1440)
  durationMinutes!: number;
}
export class ScheduleInputDto {
  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  dogId!: string;

  @ApiProperty({ type: [ScheduledExerciseInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ScheduledExerciseInputDto)
  exercises!: ScheduledExerciseInputDto[];
}

export class CopyWeekDto {
  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;

  @ApiProperty({
    example: "2026-11-23",
    description: "Monday of the week to copy",
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  weekStart!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Only these dogs (the overview filter); all visible dogs when left out",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  dogIds?: string[];
}
