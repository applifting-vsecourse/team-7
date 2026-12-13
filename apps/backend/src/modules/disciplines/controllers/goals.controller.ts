import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { DisciplinesService } from "@/modules/disciplines/services/disciplines.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import type { LibraryExercise, LibraryGoal } from "@/shared/domain/library";
import {
  ExerciseInputDto,
  ExerciseOrderDto,
  GoalInputDto,
} from "@/shared/http/dto/library-input.dto";
import {
  LibraryExerciseDto,
  LibraryGoalDto,
} from "@/shared/http/dto/library-response.dto";

@ApiTags("disciplines")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@Controller("goals")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class GoalsController {
  constructor(private readonly disciplines: DisciplinesService) {}

  @Patch(":id")
  @ApiOperation({ summary: "Update a goal's name and criterion" })
  @ApiBadRequestResponse({ description: "Invalid goal data" })
  @ApiNotFoundResponse({ description: "Goal not found" })
  @ApiOkResponse({ type: LibraryGoalDto })
  updateGoal(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: GoalInputDto,
  ): Promise<LibraryGoal> {
    return this.disciplines.updateGoal(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      "Delete an untrained goal with its exercises, dog picks and untrained plans; 409 hasHistory otherwise",
  })
  @ApiNoContentResponse({ description: "Goal deleted" })
  @ApiNotFoundResponse({ description: "Goal not found" })
  @ApiConflictResponse({
    description: "Training history exists (code hasHistory); nothing deleted",
  })
  deleteGoal(@User() user: Identity, @Param("id") id: string): Promise<void> {
    return this.disciplines.deleteGoal(user.id, id);
  }

  @Post(":id/exercises")
  @ApiOperation({ summary: "Add an exercise to a goal" })
  @ApiBadRequestResponse({ description: "Invalid exercise data" })
  @ApiNotFoundResponse({ description: "Goal not found" })
  @ApiCreatedResponse({ type: LibraryExerciseDto })
  createExercise(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: ExerciseInputDto,
  ): Promise<LibraryExercise> {
    return this.disciplines.createExercise(user.id, id, body);
  }

  @Put(":id/exercise-order")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Reorder a goal's exercises",
    description:
      "The order is purely visual: statuses, results and scheduled trainings stay as they are.",
  })
  @ApiNoContentResponse({ description: "Order saved" })
  @ApiBadRequestResponse({ description: "Invalid exercise order" })
  @ApiNotFoundResponse({ description: "Goal not found" })
  @ApiConflictResponse({
    description: "The list doesn't match the goal's current exercises",
  })
  reorderExercises(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: ExerciseOrderDto,
  ): Promise<void> {
    return this.disciplines.reorderExercises(user.id, id, body.exerciseIds);
  }
}
