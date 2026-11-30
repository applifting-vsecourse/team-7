import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { IsTimeZone } from "class-validator";
import { DogMilestonesService } from "@/modules/dogs/services/dog-milestones.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";

export class YearRecapQueryDto {
  @ApiProperty({ example: "Europe/Prague" })
  @IsTimeZone()
  timeZone!: string;
}

@ApiTags("dogs")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@ApiNotFoundResponse({ description: "Dog not found" })
@UseGuards(AuthenticatedUserGuard)
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
@Controller("dogs/:dogId/year-recap")
export class DogYearRecapController {
  constructor(private readonly milestones: DogMilestonesService) {}

  @Get()
  @ApiOperation({
    summary:
      "Get an owned dog's year recap (US-016); null outside December and January or with too few trainings",
  })
  get(
    @User() user: Identity,
    @Param("dogId") dogId: string,
    @Query() { timeZone }: YearRecapQueryDto,
  ) {
    return this.milestones.yearRecap(user.id, dogId, timeZone);
  }
}
