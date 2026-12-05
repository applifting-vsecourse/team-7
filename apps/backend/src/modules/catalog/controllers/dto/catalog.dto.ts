import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional } from "class-validator";
import {
  CATALOG_LANGUAGES,
  type CatalogLanguage,
} from "@/shared/domain/discipline-catalog";

export class CatalogLanguageDto {
  @ApiPropertyOptional({ enum: CATALOG_LANGUAGES, default: "cs" })
  @IsOptional()
  @IsIn(CATALOG_LANGUAGES)
  lng: CatalogLanguage = "cs";
}

export class CatalogCopyDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: "False when the library already had a copy" })
  created!: boolean;
}

export class CatalogExerciseDto {
  @ApiProperty()
  name!: string;
}

export class CatalogGoalDto {
  @ApiProperty()
  name!: string;

  @ApiProperty({ type: [CatalogExerciseDto] })
  exercises!: CatalogExerciseDto[];
}

export class CatalogDisciplineDto {
  @ApiProperty({ example: "nosework" })
  key!: string;

  @ApiProperty({ description: "Short label for tabs" })
  shortName!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: [CatalogGoalDto] })
  goals!: CatalogGoalDto[];
}

export class CatalogCategoryDto {
  @ApiProperty({ example: "scent" })
  key!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: [CatalogDisciplineDto] })
  disciplines!: CatalogDisciplineDto[];
}

export class CatalogDto {
  @ApiProperty({ type: [CatalogCategoryDto] })
  categories!: CatalogCategoryDto[];
}
