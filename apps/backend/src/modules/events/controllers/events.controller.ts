import {
  Body,
  Query,
  Patch,
  Delete,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from "@nestjs/swagger";
import {
  CalendarEventDto,
  EventRestorationDto,
  EventUndoResponseDto,
  PlanningExerciseDto,
  ScheduledCountDto,
  ScheduledLessonDto,
  SessionResultDto,
} from "@/modules/events/controllers/dto/events-response.dto";
import { EventsService } from "@/modules/events/services/events.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import {
  CompleteEventDto,
  EventScopeDto,
  MoveEventDto,
  UndoEventDto,
} from "./dto/event-action.dto";
import { ListEventsDto } from "./dto/list-events.dto";
import { LessonInputDto, ScheduleInputDto } from "./dto/schedule-input.dto";

@ApiTags("events")
@ApiCookieAuth()
@Controller("events")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @ApiOperation({
    summary: "List scheduled exercises owned by the signed-in user",
  })
  @ApiOkResponse({ type: [CalendarEventDto] })
  list(
    @User() user: Identity,
    @Query() range: ListEventsDto,
  ): Promise<CalendarEventDto[]> {
    return this.events.list(user.id, range);
  }

  @Get("dogs/:dogId/exercises")
  @ApiOperation({
    summary: "List assigned exercises available to schedule for an owned dog",
  })
  @ApiOkResponse({ type: [PlanningExerciseDto] })
  exercises(
    @User() user: Identity,
    @Param("dogId") dogId: string,
  ): Promise<PlanningExerciseDto[]> {
    return this.events.exercises(user.id, dogId);
  }

  @Post()
  @ApiOperation({
    summary: "Schedule assigned exercises for an owned dog atomically",
  })
  @ApiCreatedResponse({ type: ScheduledCountDto })
  schedule(
    @User() user: Identity,
    @Body() input: ScheduleInputDto,
  ): Promise<ScheduledCountDto> {
    return this.events.schedule(user.id, input);
  }
  @Post("lessons")
  @ApiOperation({
    summary: "Schedule a lesson with a trainer for an owned active dog",
  })
  @ApiExtraModels(ScheduledCountDto, ScheduledLessonDto)
  @ApiCreatedResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(ScheduledCountDto) },
        { $ref: getSchemaPath(ScheduledLessonDto) },
      ],
    },
  })
  scheduleLesson(
    @User() user: Identity,
    @Body() input: LessonInputDto,
  ): Promise<ScheduledCountDto | ScheduledLessonDto> {
    return this.events.scheduleLesson(user.id, input);
  }

  @Patch(":id/result")
  @ApiOperation({
    summary:
      "Complete an owned exercise or lesson, or edit an exercise's rating and note",
  })
  @ApiOkResponse({ type: SessionResultDto })
  complete(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() input: CompleteEventDto,
  ): Promise<SessionResultDto> {
    return this.events.complete(user.id, id, input);
  }

  @Patch(":id/schedule")
  @ApiOperation({
    summary: "Move an owned unfinished exercise to today or later",
  })
  @ApiExtraModels(SessionResultDto, EventUndoResponseDto)
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(SessionResultDto) },
        { $ref: getSchemaPath(EventUndoResponseDto) },
      ],
    },
  })
  @ApiConflictResponse({
    description:
      "The session is completed (completed), the time is occupied (duplicateTime), or the series changed concurrently",
  })
  move(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() input: MoveEventDto,
  ): Promise<SessionResultDto | EventUndoResponseDto> {
    return this.events.move(user.id, id, input);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an owned exercise with an undo token" })
  @ApiOkResponse({ type: EventUndoResponseDto })
  remove(
    @User() user: Identity,
    @Param("id") id: string,
    @Query() query: EventScopeDto,
  ): Promise<EventUndoResponseDto> {
    return this.events.discard(user.id, id, "delete", query.scope);
  }

  @Post(":id/reopen")
  @ApiOperation({
    summary: "Clear completion, rating and note with an undo token",
  })
  @ApiCreatedResponse({ type: EventUndoResponseDto })
  reopen(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<EventUndoResponseDto> {
    return this.events.discard(user.id, id, "reopen");
  }

  @Post(":id/undo")
  @ApiOperation({ summary: "Undo deletion or reopening of an owned exercise" })
  @ApiCreatedResponse({ type: EventRestorationDto })
  undo(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() input: UndoEventDto,
  ): Promise<EventRestorationDto> {
    return this.events.undo(user.id, id, input.token);
  }
}
