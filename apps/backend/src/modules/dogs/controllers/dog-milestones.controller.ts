import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { DogMilestonesService } from "@/modules/dogs/services/dog-milestones.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";

@ApiTags("dogs")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@ApiNotFoundResponse({ description: "Dog not found" })
@UseGuards(AuthenticatedUserGuard)
@Controller("dogs/:dogId/milestones")
export class DogMilestonesController {
  constructor(private readonly milestones: DogMilestonesService) {}

  @Get()
  @ApiOperation({
    summary:
      "Get an owned dog's milestones (trainings, completed goals, anniversaries) and the next training milestone",
  })
  get(@User() user: Identity, @Param("dogId") dogId: string) {
    return this.milestones.get(user.id, dogId);
  }
}
