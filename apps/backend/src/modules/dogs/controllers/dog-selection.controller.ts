import {
  Body,
  Controller,
  Delete,
  Get,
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
import type {
  DogDisciplineAssignment,
  DogDisciplineSelection,
  DogExerciseAssignment,
  DogGoalAssignment,
} from "@/modules/dogs/domain/dog-selection";
import { DogSelectionService } from "@/modules/dogs/services/dog-selection.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import type { LibraryExercise, LibraryGoal } from "@/shared/domain/library";
import {
  ExerciseInputDto,
  GoalInputDto,
} from "@/shared/http/dto/library-input.dto";
import {
  LibraryExerciseDto,
  LibraryGoalDto,
} from "@/shared/http/dto/library-response.dto";
import {
  DogDisciplineAssignmentDto,
  DogDisciplineSelectionResponseDto,
  DogExerciseAssignmentDto,
  DogGoalAssignmentDto,
} from "./dto/dog-selection-response.dto";
import {
  DogDisciplineSelectionDto,
  DogExerciseInputDto,
  DogExerciseSelectionDto,
  DogExerciseStatusDto,
  DogGoalSelectionDto,
  DogGoalStatusDto,
} from "./dto/dog-selection.dto";

type SelectionParams = {
  dogId: string;
  disciplineId: string;
  goalId: string;
  exerciseId: string;
};

@ApiTags("dog selections")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@ApiNotFoundResponse({ description: "Dog, discipline or assignment not found" })
@ApiBadRequestResponse({
  description: "Invalid selection or goal/exercise relationship",
})
@ApiConflictResponse({
  description: "Assignment exists or concurrent selection conflict",
})
@Controller("dogs/:dogId/disciplines/:disciplineId")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class DogSelectionController {
  constructor(private readonly selections: DogSelectionService) {}

  @Post()
  @ApiOperation({ summary: "Assign a discipline, including one without goals" })
  @ApiCreatedResponse({ type: DogDisciplineAssignmentDto })
  assignDiscipline(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogDisciplineAssignment> {
    const scope = { ...params, userId: user.id };
    return this.selections.assignDiscipline(scope);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Unassign a discipline and its goals, keeping the library",
  })
  @ApiNoContentResponse({ description: "Discipline assignment removed" })
  removeDiscipline(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<void> {
    return this.selections.removeDiscipline({ ...params, userId: user.id });
  }

  @Post("library-goals")
  @ApiOperation({ summary: "Create a library goal and select it for this dog" })
  @ApiCreatedResponse({ type: LibraryGoalDto })
  createGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: GoalInputDto,
  ): Promise<LibraryGoal> {
    return this.selections.createGoal({ ...params, userId: user.id }, body);
  }

  @Post("goals/:goalId/library-exercises")
  @ApiOperation({
    summary: "Create a library exercise and select it for this dog",
  })
  @ApiCreatedResponse({ type: LibraryExerciseDto })
  createExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: ExerciseInputDto,
  ): Promise<LibraryExercise> {
    return this.selections.createExercise(
      { ...params, userId: user.id },
      params.goalId,
      body,
    );
  }

  @Get("selection")
  @ApiOperation({
    summary: "Get the dog's selected goals and exercises in a discipline",
  })
  @ApiOkResponse({ type: DogDisciplineSelectionResponseDto })
  getSelection(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogDisciplineSelection> {
    return this.selections.getSelection({ ...params, userId: user.id });
  }

  @Put("selection")
  @ApiOperation({
    summary:
      "Replace the complete selection in this discipline; empty goals clears it",
  })
  @ApiOkResponse({ type: DogDisciplineSelectionResponseDto })
  replaceSelection(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogDisciplineSelectionDto,
  ): Promise<DogDisciplineSelection> {
    return this.selections.replaceSelection(
      { ...params, userId: user.id },
      body.goals,
    );
  }

  @Get("goals")
  @ApiOperation({ summary: "List this dog's goals in the discipline" })
  @ApiOkResponse({ type: [DogGoalAssignmentDto] })
  getGoals(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogGoalAssignment[]> {
    return this.selections.getGoals({ ...params, userId: user.id });
  }

  @Post("goals")
  @ApiOperation({
    summary:
      "Assign an existing library goal and selected exercises to this dog",
  })
  @ApiCreatedResponse({ type: DogGoalAssignmentDto })
  addGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogGoalSelectionDto,
  ): Promise<DogGoalAssignment> {
    return this.selections.addGoal({ ...params, userId: user.id }, body);
  }

  @Get("goals/:goalId")
  @ApiOperation({
    summary: "Get a dog goal assignment with its selected exercises",
  })
  @ApiOkResponse({ type: DogGoalAssignmentDto })
  getGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogGoalAssignment> {
    return this.selections.getGoal(
      { ...params, userId: user.id },
      params.goalId,
    );
  }

  @Put("goals/:goalId")
  @ApiOperation({
    summary:
      "Assign a goal or replace its selected exercises, preserving completion",
  })
  @ApiOkResponse({ type: DogGoalAssignmentDto })
  replaceGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseSelectionDto,
  ): Promise<DogGoalAssignment> {
    return this.selections.replaceGoal(
      { ...params, userId: user.id },
      { goalId: params.goalId, exerciseIds: body.exerciseIds },
    );
  }

  @Patch("goals/:goalId")
  @ApiOperation({
    summary:
      "Set the dog's goal in progress, paused or completed; its exercises keep their status",
  })
  @ApiOkResponse({ type: DogGoalAssignmentDto })
  setGoalStatus(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogGoalStatusDto,
  ): Promise<DogGoalAssignment> {
    return this.selections.setGoalStatus(
      { ...params, userId: user.id },
      params.goalId,
      body.status,
    );
  }

  @Delete("goals/:goalId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Remove the dog's goal and its exercise assignments",
  })
  @ApiNoContentResponse({ description: "Goal assignment removed" })
  removeGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<void> {
    return this.selections.removeGoal(
      { ...params, userId: user.id },
      params.goalId,
    );
  }

  @Get("goals/:goalId/exercises")
  @ApiOperation({ summary: "List the dog's selected exercises for a goal" })
  @ApiOkResponse({ type: [DogExerciseAssignmentDto] })
  getExercises(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogExerciseAssignment[]> {
    return this.selections.getExercises(
      { ...params, userId: user.id },
      params.goalId,
    );
  }

  @Post("goals/:goalId/exercises")
  @ApiOperation({
    summary:
      "Assign an existing library exercise; repeated assignments have no effect",
  })
  @ApiCreatedResponse({ type: DogExerciseAssignmentDto })
  addExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseInputDto,
  ): Promise<DogExerciseAssignment> {
    return this.selections.addExercise(
      { ...params, userId: user.id },
      params.goalId,
      body.exerciseId,
    );
  }

  @Get("goals/:goalId/exercises/:exerciseId")
  @ApiOperation({ summary: "Get a dog exercise assignment" })
  @ApiOkResponse({ type: DogExerciseAssignmentDto })
  getExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<DogExerciseAssignment> {
    return this.selections.getExercise(
      { ...params, userId: user.id },
      params.goalId,
      params.exerciseId,
    );
  }

  @Patch("goals/:goalId/exercises/:exerciseId")
  @ApiOperation({
    summary:
      "Set the dog's exercise in progress, paused or mastered; the goal keeps its status",
  })
  @ApiOkResponse({ type: DogExerciseAssignmentDto })
  setExerciseStatus(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseStatusDto,
  ): Promise<DogExerciseAssignment> {
    return this.selections.setExerciseStatus(
      { ...params, userId: user.id },
      params.goalId,
      params.exerciseId,
      body.status,
    );
  }

  @Delete("goals/:goalId/exercises/:exerciseId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Remove the exercise assignment, keeping the dog's goal",
  })
  @ApiNoContentResponse({ description: "Exercise assignment removed" })
  removeExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
  ): Promise<void> {
    return this.selections.removeExercise(
      { ...params, userId: user.id },
      params.goalId,
      params.exerciseId,
    );
  }
}
