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
  DisciplineDetail,
  DisciplineSummary,
} from "@/modules/disciplines/domain/discipline-details";
import { DisciplinesService } from "@/modules/disciplines/services/disciplines.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import type { LibraryDiscipline, LibraryGoal } from "@/shared/domain/library";
import {
  DisciplineInputDto,
  GoalInputDto,
} from "@/shared/http/dto/library-input.dto";
import {
  LibraryDisciplineDto,
  LibraryGoalDto,
} from "@/shared/http/dto/library-response.dto";
import {
  DisciplineDetailDto,
  DisciplineSummaryDto,
} from "./dto/discipline-response.dto";

@ApiTags("disciplines")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@Controller("disciplines")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class DisciplinesController {
  constructor(private readonly disciplines: DisciplinesService) {}

  @Get()
  @ApiOperation({ summary: "List disciplines owned by the signed-in user" })
  @ApiOkResponse({ type: [DisciplineSummaryDto] })
  getDisciplines(@User() user: Identity): Promise<DisciplineSummary[]> {
    return this.disciplines.getDisciplines(user.id);
  }

  @Post()
  @ApiOperation({ summary: "Create a discipline owned by the signed-in user" })
  @ApiBadRequestResponse({ description: "Invalid discipline data" })
  @ApiCreatedResponse({ type: LibraryDisciplineDto })
  createDiscipline(
    @User() user: Identity,
    @Body() body: DisciplineInputDto,
  ): Promise<LibraryDiscipline> {
    return this.disciplines.createDiscipline(user.id, body);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a discipline with its goals and exercises" })
  @ApiNotFoundResponse({ description: "Discipline not found" })
  @ApiOkResponse({ type: DisciplineDetailDto })
  getDiscipline(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<DisciplineDetail> {
    return this.disciplines.getDiscipline(user.id, id);
  }

  @Patch(":id")
  @ApiOperation({
    summary: "Update a discipline's name, description and category",
  })
  @ApiBadRequestResponse({ description: "Invalid discipline data" })
  @ApiNotFoundResponse({ description: "Discipline not found" })
  @ApiOkResponse({ type: LibraryDisciplineDto })
  updateDiscipline(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: DisciplineInputDto,
  ): Promise<LibraryDiscipline> {
    return this.disciplines.updateDiscipline(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      "Delete an untrained discipline with its goals, exercises, dog picks and untrained plans; 409 hasHistory otherwise",
  })
  @ApiNoContentResponse({ description: "Discipline deleted" })
  @ApiNotFoundResponse({ description: "Discipline not found" })
  @ApiConflictResponse({
    description: "Training history exists (code hasHistory); nothing deleted",
  })
  deleteDiscipline(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<void> {
    return this.disciplines.deleteDiscipline(user.id, id);
  }

  @Post(":id/goals")
  @ApiOperation({ summary: "Add a goal to a discipline" })
  @ApiBadRequestResponse({ description: "Invalid goal data" })
  @ApiNotFoundResponse({ description: "Discipline not found" })
  @ApiCreatedResponse({ type: LibraryGoalDto })
  createGoal(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: GoalInputDto,
  ): Promise<LibraryGoal> {
    return this.disciplines.createGoal(user.id, id, body);
  }
}
