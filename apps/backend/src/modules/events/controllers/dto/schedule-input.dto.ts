import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsIn,
  IsOptional,
  ArrayUnique,
  IsNotEmpty,
  IsString,
  IsTimeZone,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

export class RepeatInputDto {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  days!: number[];

  @ApiProperty({ enum: ["weeks", "date"] })
  @IsIn(["weeks", "date"])
  endType!: "weeks" | "date";

  @ApiProperty({ minimum: 1, maximum: 261 })
  @IsInt()
  @Min(1)
  @Max(261)
  weeks!: number;

  @ApiPropertyOptional({ format: "date" })
  @IsOptional()
  @IsDateString({ strict: true })
  until?: string;
}

export class ScheduledExerciseInputDto {
  @ApiPropertyOptional({ type: RepeatInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RepeatInputDto)
  repeat?: RepeatInputDto;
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
  @ApiPropertyOptional({ type: RepeatInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RepeatInputDto)
  repeat?: RepeatInputDto;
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
