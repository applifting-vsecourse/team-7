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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import {
  ExerciseInputDto,
  GoalInputDto,
} from "@/modules/disciplines/controllers/dto/library-input.dto";
import { DogSelectionService } from "@/modules/dogs/services/dog-selection.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import { nextExercisePosition } from "@/shared/domain/exercise-order";
import { optionalText } from "@/shared/utils/optional-text";
import {
  DogDisciplineSelectionDto,
  DogExerciseInputDto,
  DogExerciseSelectionDto,
  DogExerciseStatusDto,
  DogGoalExamDto,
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
  assignDiscipline(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      tx.dogDiscipline.upsert({
        where: {
          dogId_disciplineId: {
            dogId: params.dogId,
            disciplineId: params.disciplineId,
          },
        },
        create: { dogId: params.dogId, disciplineId: params.disciplineId },
        update: {},
      }),
    );
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Unassign a discipline and its goals, keeping the library",
  })
  removeDiscipline(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, async (tx) => {
      await tx.dogGoal.deleteMany({
        where: {
          dogId: params.dogId,
          goal: { disciplineId: params.disciplineId },
        },
      });
      await tx.dogDiscipline.deleteMany({
        where: { dogId: params.dogId, disciplineId: params.disciplineId },
      });
      await this.selections.clearUnassignedSessions(tx, scope);
    });
  }

  @Post("library-goals")
  @ApiOperation({ summary: "Create a library goal and select it for this dog" })
  createGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: GoalInputDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, async (tx) => {
      const goal = await tx.goal.create({
        data: {
          disciplineId: params.disciplineId,
          name: body.name.trim(),
          criterion: optionalText(body.criterion),
        },
      });
      await this.selections.replaceGoal(tx, scope, {
        goalId: goal.id,
        exerciseIds: [],
      });
      return goal;
    });
  }

  @Post("goals/:goalId/library-exercises")
  @ApiOperation({
    summary: "Create a library exercise and select it for this dog",
  })
  createExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: ExerciseInputDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, async (tx) => {
      await this.selections.getGoal(tx, scope, params.goalId);
      const exercise = await tx.exercise.create({
        data: {
          goalId: params.goalId,
          position: await nextExercisePosition(tx, params.goalId),
          name: body.name.trim(),
          procedure: optionalText(body.procedure),
        },
      });
      await this.selections.addExercise(tx, scope, params.goalId, exercise.id);
      return exercise;
    });
  }

  @Get("selection")
  @ApiOperation({
    summary: "Get the dog's selected goals and exercises in a discipline",
  })
  getSelection(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.read(scope, async (tx) => ({
      goals: await this.selections.list(tx, scope),
    }));
  }

  @Put("selection")
  @ApiOperation({
    summary:
      "Replace the complete selection in this discipline; empty goals clears it",
  })
  replaceSelection(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogDisciplineSelectionDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.replace(tx, scope, body.goals),
    );
  }

  @Get("goals")
  @ApiOperation({ summary: "List this dog's goals in the discipline" })
  getGoals(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.read(scope, (tx) => this.selections.list(tx, scope));
  }

  @Post("goals")
  @ApiOperation({
    summary:
      "Assign an existing library goal and selected exercises to this dog",
  })
  addGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogGoalSelectionDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.addGoal(tx, scope, body),
    );
  }

  @Get("goals/:goalId")
  @ApiOperation({
    summary: "Get a dog goal assignment with its selected exercises",
  })
  getGoal(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.read(scope, (tx) =>
      this.selections.getGoal(tx, scope, params.goalId),
    );
  }

  @Put("goals/:goalId")
  @ApiOperation({
    summary:
      "Assign a goal or replace its selected exercises, preserving completion",
  })
  replaceGoal(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseSelectionDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.replaceGoal(tx, scope, {
        goalId: params.goalId,
        exerciseIds: body.exerciseIds,
      }),
    );
  }

  @Patch("goals/:goalId")
  @ApiOperation({
    summary:
      "Set the dog's goal in progress, paused or completed; its exercises keep their status",
  })
  setGoalStatus(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogGoalStatusDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.setGoalStatus(tx, scope, params.goalId, body.status),
    );
  }

  @Put("goals/:goalId/exam")
  @ApiOperation({
    summary:
      "Set or clear the date and name of an exam or competition for the dog's goal (US-015)",
  })
  setGoalExam(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogGoalExamDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.setGoalExam(tx, scope, params.goalId, body),
    );
  }

  @Delete("goals/:goalId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Remove the dog's goal and its exercise assignments",
  })
  @ApiNoContentResponse({ description: "Goal assignment removed" })
  removeGoal(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.removeGoal(tx, scope, params.goalId),
    );
  }

  @Get("goals/:goalId/exercises")
  @ApiOperation({ summary: "List the dog's selected exercises for a goal" })
  getExercises(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.read(
      scope,
      async (tx) =>
        (await this.selections.getGoal(tx, scope, params.goalId)).exercises,
    );
  }

  @Post("goals/:goalId/exercises")
  @ApiOperation({
    summary:
      "Assign an existing library exercise; repeated assignments have no effect",
  })
  addExercise(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseInputDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.addExercise(tx, scope, params.goalId, body.exerciseId),
    );
  }

  @Get("goals/:goalId/exercises/:exerciseId")
  @ApiOperation({ summary: "Get a dog exercise assignment" })
  getExercise(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.read(scope, (tx) =>
      this.selections.getExercise(tx, scope, params.goalId, params.exerciseId),
    );
  }

  @Patch("goals/:goalId/exercises/:exerciseId")
  @ApiOperation({
    summary:
      "Set the dog's exercise in progress, paused or mastered; the goal keeps its status",
  })
  setExerciseStatus(
    @User() user: Identity,
    @Param() params: SelectionParams,
    @Body() body: DogExerciseStatusDto,
  ) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.setExerciseStatus(
        tx,
        scope,
        params.goalId,
        params.exerciseId,
        body.status,
      ),
    );
  }

  @Delete("goals/:goalId/exercises/:exerciseId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Remove the exercise assignment, keeping the dog's goal",
  })
  @ApiNoContentResponse({ description: "Exercise assignment removed" })
  removeExercise(@User() user: Identity, @Param() params: SelectionParams) {
    const scope = { ...params, userId: user.id };
    return this.selections.run(scope, (tx) =>
      this.selections.removeExercise(
        tx,
        scope,
        params.goalId,
        params.exerciseId,
      ),
    );
  }
}
