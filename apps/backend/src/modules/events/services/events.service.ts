import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaService } from "@/core/prisma/prisma.service";
import { Prisma, type ScheduledExercise } from "@/generated/prisma/client";
import { withEventFlags } from "@/shared/domain/event-videos";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import { plannableDogExercise } from "@/shared/domain/exercise-status";
import {
  dayMs,
  localDayOf,
  shiftDay,
  weekStartOf,
} from "@/shared/domain/local-calendar";
import { isTrainingMilestone } from "@/shared/domain/milestones";
import {
  assertDogAccess,
  subscriptionAccess,
} from "@/shared/subscription/subscription-access";

export type ScheduleInput = {
  dogId: string;
  timeZone: string;
  exercises: {
    exerciseId: string;
    startsAt: string;
    durationMinutes: number;
  }[];
};

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async exercises(userId: string, dogId: string) {
    await assertDogAccess(this.prisma, userId, dogId);
    const dog = await this.prisma.dog.findFirst({
      where: { id: dogId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    // Paused goals and exercises come along so the dialog can list them as
    // read-only; completed goals and mastered exercises are left out.
    const assignments = await this.prisma.dogGoal.findMany({
      where: {
        dogId,
        status: { not: "completed" },
        goal: { discipline: { userId } },
      },
      include: {
        goal: { include: { discipline: true } },
        exercises: {
          where: { status: { not: "mastered" } },
          include: { exercise: true },
          orderBy: dogExerciseOrder,
        },
      },
      orderBy: { createdAt: "asc" },
    });
    return assignments.flatMap(({ goal, status: goalStatus, exercises }) =>
      exercises.map(({ exercise, status }) => ({
        id: exercise.id,
        name: exercise.name,
        status,
        goalId: goal.id,
        goalName: goal.name,
        goalStatus,
        disciplineId: goal.discipline.id,
        disciplineName: goal.discipline.name,
      })),
    );
  }

  list(userId: string, range: { from: string; to: string }) {
    const from = new Date(range.from);
    const to = new Date(range.to);
    const duration = to.getTime() - from.getTime();
    if (!Number.isFinite(duration) || duration <= 0 || duration > 62 * 86400000)
      throw new BadRequestException("Choose a range of at most 62 days");
    return this.listVisible(userId, from, to);
  }

  private async listVisible(userId: string, from: Date, to: Date) {
    const access = await subscriptionAccess(this.prisma, userId);
    return this.prisma.scheduledExercise
      .findMany({
        where: {
          dog: { userId, archivedAt: null },
          ...(!access.isPlus ? { dogId: access.activeDogId ?? "" } : {}),
          deletedAt: null,
          OR: [
            { completedAt: { gte: from, lt: to } },
            { completedAt: null, startsAt: { gte: from, lt: to } },
          ],
        },
        omit: { undoToken: true, undoState: true, deletedAt: true },
        include: {
          dog: { select: { id: true, name: true, avatarVersion: true } },
          exercise: {
            select: {
              id: true,
              name: true,
              procedure: true,
              goal: {
                select: {
                  id: true,
                  name: true,
                  discipline: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      })
      .then((events) => withEventFlags(this.prisma, userId, events));
  }

  async schedule(userId: string, input: ScheduleInput) {
    for (const exercise of input.exercises)
      this.validateDate(exercise.startsAt, input.timeZone);
    return this.prisma.$transaction(async (tx) => {
      await assertDogAccess(tx, userId, input.dogId);
      const dog = await tx.dog.findFirst({
        where: { id: input.dogId, userId, archivedAt: null },
        select: { id: true },
      });
      if (!dog) throw new NotFoundException("Dog not found");
      const ids = [...new Set(input.exercises.map((item) => item.exerciseId))];
      const count = await tx.dogExercise.count({
        where: {
          dogId: dog.id,
          exerciseId: { in: ids },
          ...plannableDogExercise(userId),
        },
      });
      if (count !== ids.length)
        throw new BadRequestException(
          "Exercise is not assigned to this dog, or it or its goal is not in progress",
        );
      return tx.scheduledExercise.createMany({
        data: input.exercises.map((item) => ({
          ...item,
          dogId: dog.id,
          startsAt: new Date(item.startsAt),
        })),
      });
    });
  }
  /**
   * US-011: copies every training planned in a local week (completed or not,
   * lessons included) to the same weekday and time a week later, as open
   * trainings. Only the handler's visible dogs, only exercises still
   * plannable. A week that already has a plan is left alone (409), so a
   * double tap can't duplicate it.
   */
  async copyWeek(
    userId: string,
    {
      weekStart,
      timeZone,
      dogIds,
    }: { weekStart: string; timeZone: string; dogIds?: string[] },
  ) {
    if (
      Number.isNaN(Date.parse(weekStart)) ||
      weekStartOf(weekStart) !== weekStart
    )
      throw new BadRequestException("weekStart must be a Monday");
    const dayOf = localDayOf(timeZone);
    const nextWeek = shiftDay(weekStart, 7);
    const range = (start: string) => ({
      gte: new Date(Date.parse(start) - dayMs),
      lt: new Date(Date.parse(shiftDay(start, 7)) + dayMs),
    });
    const inWeek = (start: string) => (date: Date) => {
      const day = dayOf(date);
      return day >= start && day <= shiftDay(start, 6);
    };
    return this.prisma.$transaction(async (tx) => {
      const access = await subscriptionAccess(tx, userId);
      // Free sees only its active dog; the overview filter narrows further.
      const visible = access.isPlus ? dogIds : [access.activeDogId ?? ""];
      const where = {
        dog: { userId, archivedAt: null },
        ...(visible
          ? {
              dogId: {
                in: dogIds
                  ? visible.filter((id) => dogIds.includes(id))
                  : visible,
              },
            }
          : {}),
        deletedAt: null,
      };
      const target = await tx.scheduledExercise.findMany({
        where: { ...where, startsAt: range(nextWeek) },
        select: { startsAt: true },
      });
      if (target.some(({ startsAt }) => inWeek(nextWeek)(startsAt)))
        throw new ConflictException("The next week already has a plan");
      const source = (
        await tx.scheduledExercise.findMany({
          where: { ...where, startsAt: range(weekStart) },
          select: {
            kind: true,
            dogId: true,
            exerciseId: true,
            startsAt: true,
            durationMinutes: true,
          },
          orderBy: { startsAt: "asc" },
        })
      ).filter(({ startsAt }) => inWeek(weekStart)(startsAt));
      const exerciseIds = [
        ...new Set(source.flatMap(({ exerciseId }) => exerciseId ?? [])),
      ];
      const plannable = new Set(
        (
          await tx.dogExercise.findMany({
            where: {
              exerciseId: { in: exerciseIds },
              ...plannableDogExercise(userId),
            },
            select: { dogId: true, exerciseId: true },
          })
        ).map(({ dogId, exerciseId }) => `${dogId}:${exerciseId}`),
      );
      const data = source
        .filter(
          ({ kind, dogId, exerciseId }) =>
            kind === "lesson" || plannable.has(`${dogId}:${exerciseId}`),
        )
        .map((event) => ({
          ...event,
          startsAt: new Date(event.startsAt.getTime() + 7 * dayMs),
        }))
        // Copies of trainings that would land in the past are dropped.
        .filter(({ startsAt }) => startsAt.getTime() > Date.now());
      if (data.length > 0) await tx.scheduledExercise.createMany({ data });
      return { created: data.length };
    });
  }

  async scheduleLesson(
    userId: string,
    input: Omit<ScheduleInput, "exercises"> & {
      startsAt: string;
      durationMinutes: number;
    },
  ) {
    this.validateDate(input.startsAt, input.timeZone);
    await assertDogAccess(this.prisma, userId, input.dogId);
    const dog = await this.prisma.dog.findFirst({
      where: { id: input.dogId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    return this.prisma.scheduledExercise.create({
      data: {
        kind: "lesson",
        dogId: dog.id,
        startsAt: new Date(input.startsAt),
        durationMinutes: input.durationMinutes,
      },
      select: { id: true },
    });
  }

  private async owned(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    includeDeleted = false,
  ) {
    const event = await tx.scheduledExercise.findFirst({
      where: {
        id,
        dog: { userId, archivedAt: null },
        ...(!includeDeleted && { deletedAt: null }),
      },
    });
    if (!event) throw new NotFoundException("Scheduled exercise not found");
    await assertDogAccess(tx, userId, event.dogId);
    return event;
  }

  complete(
    userId: string,
    id: string,
    result: {
      rating?: number;
      note?: string;
      helped?: string[];
      successfulAttempts?: number | null;
      totalAttempts?: number | null;
      elapsedSeconds?: number | null;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const event = await this.owned(tx, userId, id);
      const lesson = event.kind === "lesson";
      const measurement = [
        result.successfulAttempts,
        result.totalAttempts,
        result.elapsedSeconds,
      ];
      const hasMeasurement = measurement.some((value) => value !== undefined);
      if (
        hasMeasurement &&
        (lesson ||
          !(
            measurement.every((value) => value === null) ||
            measurement.every(
              (value) =>
                typeof value === "number" &&
                Number.isInteger(value) &&
                value >= 0,
            )
          ))
      )
        throw new BadRequestException(
          "Provide all measurement fields together",
        );
      if (
        typeof result.successfulAttempts === "number" &&
        result.successfulAttempts > result.totalAttempts!
      )
        throw new BadRequestException(
          "Successful attempts cannot exceed total attempts",
        );
      // A lesson is only marked done; an exercise always carries its rating.
      if (
        lesson &&
        (result.rating !== undefined ||
          result.note !== undefined ||
          result.helped !== undefined)
      )
        throw new BadRequestException("A lesson has no rating or note");
      if (!lesson && result.rating === undefined)
        throw new BadRequestException("Rate the exercise from 1 to 5");
      const updated = await tx.scheduledExercise.update({
        where: { id },
        data: {
          rating: result.rating ?? null,
          note: result.note?.trim() || null,
          helped: [...new Set(result.helped ?? [])],
          ...(hasMeasurement
            ? {
                successfulAttempts: result.successfulAttempts,
                totalAttempts: result.totalAttempts,
                elapsedSeconds: result.elapsedSeconds,
              }
            : {}),
          // Early completion belongs to today; overdue completion keeps its date.
          completedAt:
            event.completedAt ??
            new Date(Math.min(event.startsAt.getTime(), Date.now())),
          undoToken: null,
          undoState: Prisma.DbNull,
        },
      });
      // US-009: only a first completion can reach a milestone, not an edit.
      const count = event.completedAt
        ? 0
        : await tx.scheduledExercise.count({
            where: {
              dogId: event.dogId,
              deletedAt: null,
              completedAt: { not: null },
            },
          });
      return {
        ...updated,
        milestone: isTrainingMilestone(count) ? { count } : null,
      };
    });
  }

  private validateDate(value: string, timeZone: string) {
    const dayOf = localDayOf(timeZone);
    if (dayOf(new Date(value)) < dayOf(new Date()))
      throw new BadRequestException("Choose today or a future date");
  }

  async move(
    userId: string,
    id: string,
    input: { startsAt: string; durationMinutes: number; timeZone: string },
  ) {
    this.validateDate(input.startsAt, input.timeZone);
    const startsAt = new Date(input.startsAt);
    return this.prisma.$transaction(async (tx) => {
      const event = await this.owned(tx, userId, id);
      if (event.completedAt)
        throw new ConflictException("Completed exercises cannot be moved");
      // A move must not give the dog the same exercise twice on one day in the
      // handler's timezone. 26 hours either side covers DST days. Lessons have
      // no exercise, so any number of them may share a day.
      const dayOf = localDayOf(input.timeZone);
      const day = dayOf(startsAt);
      const window = 26 * 3600000;
      const sameExercise =
        event.kind === "lesson"
          ? []
          : await tx.scheduledExercise.findMany({
              where: {
                id: { not: id },
                dogId: event.dogId,
                exerciseId: event.exerciseId,
                deletedAt: null,
                startsAt: {
                  gt: new Date(startsAt.getTime() - window),
                  lt: new Date(startsAt.getTime() + window),
                },
              },
              select: { startsAt: true },
            });
      if (sameExercise.some((other) => dayOf(other.startsAt) === day))
        throw new ConflictException(
          "This dog already has this exercise scheduled on that day",
        );
      return tx.scheduledExercise.update({
        where: { id },
        data: {
          startsAt,
          durationMinutes: input.durationMinutes,
          undoToken: null,
          undoState: Prisma.DbNull,
        },
      });
    });
  }

  private snapshot(event: ScheduledExercise) {
    return {
      rating: event.rating,
      successfulAttempts: event.successfulAttempts ?? null,
      totalAttempts: event.totalAttempts ?? null,
      elapsedSeconds: event.elapsedSeconds ?? null,
      note: event.note,
      helped: event.helped,
      completedAt: event.completedAt?.toISOString() ?? null,
      deletedAt: event.deletedAt?.toISOString() ?? null,
    };
  }

  discard(userId: string, id: string, action: "delete" | "reopen") {
    return this.prisma.$transaction(async (tx) => {
      const event = await this.owned(tx, userId, id);
      if (action === "reopen" && !event.completedAt)
        throw new ConflictException("Exercise is not completed");
      const token = randomUUID();
      await tx.scheduledExercise.update({
        where: { id },
        data: {
          ...(action === "delete"
            ? { deletedAt: new Date() }
            : {
                rating: null,
                note: null,
                helped: [],
                completedAt: null,
                successfulAttempts: null,
                totalAttempts: null,
                elapsedSeconds: null,
              }),
          undoToken: token,
          undoState: this.snapshot(event),
        },
      });
      return { token };
    });
  }

  undo(userId: string, id: string, token: string) {
    return this.prisma.$transaction(async (tx) => {
      const event = await this.owned(tx, userId, id, true);
      if (event.undoToken !== token || !event.undoState)
        throw new ConflictException("This action can no longer be undone");
      const previous = event.undoState as ReturnType<EventsService["snapshot"]>;
      const { count } = await tx.scheduledExercise.updateMany({
        where: { id, undoToken: token },
        data: {
          rating: previous.rating,
          successfulAttempts: previous.successfulAttempts ?? null,
          totalAttempts: previous.totalAttempts ?? null,
          elapsedSeconds: previous.elapsedSeconds ?? null,
          note: previous.note,
          helped: previous.helped ?? [],
          completedAt: previous.completedAt
            ? new Date(previous.completedAt)
            : null,
          deletedAt: previous.deletedAt ? new Date(previous.deletedAt) : null,
          undoToken: null,
          undoState: Prisma.DbNull,
        },
      });
      if (!count)
        throw new ConflictException("This action can no longer be undone");
      return { restored: true };
    });
  }
}
