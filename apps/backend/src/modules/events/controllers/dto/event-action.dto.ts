import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { HELPED_TAGS } from "@/shared/domain/helped-tags";

export class CompleteEventDto {
  @ApiPropertyOptional({ minimum: 0, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  successfulAttempts?: number | null;

  @ApiPropertyOptional({ minimum: 0, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  totalAttempts?: number | null;

  @ApiPropertyOptional({ minimum: 0, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(86400)
  elapsedSeconds?: number | null;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 5,
    description: "Required for exercises; a lesson with a trainer has none",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @ApiPropertyOptional({ enum: HELPED_TAGS, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(HELPED_TAGS.length)
  @IsIn(HELPED_TAGS, { each: true })
  helped?: string[];
}
export class MoveEventDto {
  @ApiProperty({ format: "date-time" })
  @IsDateString({ strict: true })
  startsAt!: string;

  @ApiProperty({ minimum: 1, maximum: 1440 })
  @IsInt()
  @Min(1)
  @Max(1440)
  durationMinutes!: number;

  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;
}
export class UndoEventDto {
  @ApiProperty()
  @IsUUID()
  token!: string;
}
