import { ApiProperty } from "@nestjs/swagger";
import { IsTimeZone, Matches } from "class-validator";

const day = /^\d{4}-\d{2}-\d{2}$/;

export class AnalyticsQueryDto {
  @ApiProperty({ example: "2026-11-01", description: "First day, inclusive" })
  @Matches(day)
  from!: string;

  @ApiProperty({ example: "2026-11-30", description: "Last day, inclusive" })
  @Matches(day)
  to!: string;

  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;
}
