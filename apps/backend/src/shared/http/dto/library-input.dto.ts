import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { CATEGORY_KEYS } from "@/shared/domain/discipline-catalog";
import {
  type DisciplineInput,
  type ExerciseInput,
  type GoalInput,
  NAME_MAX_LENGTH,
  TEXT_MAX_LENGTH,
} from "@/shared/domain/library";

const nonblank = { message: "name must contain a non-whitespace character" };

export class DisciplineInputDto implements DisciplineInput {
  @ApiProperty({ example: "Agility", maxLength: NAME_MAX_LENGTH })
  @IsString()
  @Matches(/\S/, nonblank)
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({
    example: "Překážky, slalom a vedení na dálku.",
    maxLength: TEXT_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  description?: string;

  @ApiPropertyOptional({
    enum: CATEGORY_KEYS,
    nullable: true,
    description:
      "Catalog category key; null clears it, omitted keeps it on update",
  })
  @IsOptional()
  @IsIn(CATEGORY_KEYS)
  category?: string | null;
}

export class GoalInputDto implements GoalInput {
  @ApiProperty({
    example: "Slalom 12 tyček bez chyby",
    maxLength: NAME_MAX_LENGTH,
  })
  @IsString()
  @Matches(/\S/, nonblank)
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({
    example: "3 průchody bez chyby za sebou na dvou různých trénincích.",
    description: "When the goal counts as achieved",
    maxLength: TEXT_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  criterion?: string;
}

export class ExerciseStepDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID("4")
  id!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MaxLength(300)
  text!: string;
}

export class ExerciseInputDto implements ExerciseInput {
  @ApiProperty({ example: "Přivolání od hračky", maxLength: NAME_MAX_LENGTH })
  @IsString()
  @Matches(/\S/, nonblank)
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({
    example: "Pes si hraje s hračkou, přivolat ve chvíli nejvyšší hry.",
    maxLength: TEXT_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX_LENGTH)
  procedure?: string;

  @ApiPropertyOptional({ type: [ExerciseStepDto], maxItems: 30 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique((step: ExerciseStepDto) => step?.id)
  @ValidateNested({ each: true })
  @Type(() => ExerciseStepDto)
  steps?: ExerciseStepDto[];
}

// Far above any real goal; bounds the work validation does on a request.
export const EXERCISE_ORDER_MAX_SIZE = 500;
const ID_MAX_LENGTH = 100;

export class ExerciseOrderDto {
  @ApiProperty({
    type: [String],
    description: "Every exercise of the goal, in the new order",
    maxItems: EXERCISE_ORDER_MAX_SIZE,
  })
  @IsArray()
  @ArrayMaxSize(EXERCISE_ORDER_MAX_SIZE)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(ID_MAX_LENGTH, { each: true })
  exerciseIds!: string[];
}
