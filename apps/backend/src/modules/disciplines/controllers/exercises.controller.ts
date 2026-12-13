import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { DisciplinesService } from "@/modules/disciplines/services/disciplines.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import type { LibraryExercise } from "@/shared/domain/library";
import { ExerciseInputDto } from "@/shared/http/dto/library-input.dto";
import { LibraryExerciseDto } from "@/shared/http/dto/library-response.dto";

@ApiTags("disciplines")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@Controller("exercises")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class ExercisesController {
  constructor(private readonly disciplines: DisciplinesService) {}

  @Patch(":id")
  @ApiOperation({ summary: "Update an exercise's name and procedure" })
  @ApiBadRequestResponse({ description: "Invalid exercise data" })
  @ApiNotFoundResponse({ description: "Exercise not found" })
  @ApiOkResponse({ type: LibraryExerciseDto })
  updateExercise(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: ExerciseInputDto,
  ): Promise<LibraryExercise> {
    return this.disciplines.updateExercise(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      "Delete an untrained exercise with its dog picks and untrained plans; 409 hasHistory otherwise",
  })
  @ApiNoContentResponse({ description: "Exercise deleted" })
  @ApiNotFoundResponse({ description: "Exercise not found" })
  @ApiConflictResponse({
    description: "Training history exists (code hasHistory); nothing deleted",
  })
  deleteExercise(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<void> {
    return this.disciplines.deleteExercise(user.id, id);
  }
}
