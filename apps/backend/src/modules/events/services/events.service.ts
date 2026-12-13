import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaService } from "@/core/prisma/prisma.service";
import { Prisma, type ScheduledExercise } from "@/generated/prisma/client";
import { firstTakenTime } from "@/modules/events/domain/exercise-times";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import { withEventFlags } from "@/shared/domain/event-videos";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import { plannableDogExercise } from "@/shared/domain/exercise-status";
import { shiftDay } from "@/shared/domain/local-calendar";
import { localDayOf } from "@/shared/domain/local-calendar";
import {
  recurrenceDates,
  localTimeOf,
  atLocalTime,
  type RepeatInput,
} from "@/shared/domain/recurrence";
import {
  assertDogAccess,
  subscriptionAccess,
} from "@/shared/subscription/subscription-access";

const sessionResultSelect = {
  id: true,
  createdAt: true,
  dogId: true,
  exerciseId: true,
  completedAt: true,
  seriesId: true,
  kind: true,
  startsAt: true,
  durationMinutes: true,
  rating: true,
  successfulAttempts: true,
  totalAttempts: true,
  elapsedSeconds: true,
  note: true,
} satisfies Prisma.ScheduledExerciseSelect;

const duplicateTime = () =>
  new ConflictException({
    code: "duplicateTime",
    message: "This dog already has this exercise scheduled at that time",
  });

const exerciseTimeIndex = "scheduled_exercise_dog_exercise_starts_at_key";

type UniqueViolation = {
  code?: unknown;
  meta?: {
    target?: unknown;
    driverAdapterError?: { cause?: { constraint?: { index?: unknown } } };
  };
};

/** Only the exercise-time index means "duplicateTime"; other unique
 * violations keep their own error. */
export const isExerciseTimeViolation = (error: unknown) => {
  const { code, meta } = (error ?? {}) as UniqueViolation;
  return (
    code === "P2002" &&
    (meta?.driverAdapterError?.cause?.constraint?.index === exerciseTimeIndex ||
      meta?.target === exerciseTimeIndex)
  );
};

/** A concurrent write that slipped past the check hits the unique index. */
const conflictOnDuplicate = async <T>(write: Promise<T>) => {
  try {
    return await write;
  } catch (error) {
    if (isExerciseTimeViolation(error)) throw duplicateTime();
    throw error;
  }
};

export type ScheduleInput = {
  dogId: string;
  timeZone: string;
  exercises: {
    exerciseId: string;
    repeat?: RepeatInput;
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
              steps: true,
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
    const write = this.prisma.$transaction(async (tx) => {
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
      const rows = (
        await Promise.all(
          input.exercises.map(async ({ repeat, ...item }) => {
            const startsAt = new Date(item.startsAt);
            if (!repeat) return [{ ...item, dogId: dog.id, startsAt }];
            const { dates, until, time } = recurrenceDates(
              startsAt,
              repeat,
              input.timeZone,
            );
            const series = await tx.exerciseSeries.create({
              data: {
                dogId: dog.id,
                ...repeat,
                until,
                time,
                timeZone: input.timeZone,
                startsAt,
                durationMinutes: item.durationMinutes,
              },
            });
            return dates.map((date) => ({
              ...item,
              dogId: dog.id,
              startsAt: date,
              seriesId: series.id,
            }));
          }),
        )
      ).flat();
      for (const exerciseId of ids)
        await this.assertFreeTimes(
          tx,
          dog.id,
          exerciseId,
          rows
            .filter((row) => row.exerciseId === exerciseId)
            .map((row) => row.startsAt),
        );
      const created = await tx.scheduledExercise.createMany({ data: rows });
      await recordAnalyticsEvent(
        tx,
        userId,
        "exercise_scheduled",
        created.count,
      );
      return created;
    });
    return conflictOnDuplicate(write);
  }

  /** The one check behind "no exercise twice at the same time" (#156); the
   * partial unique index backs it up against concurrent writes. */
  private async assertFreeTimes(
    tx: Prisma.TransactionClient,
    dogId: string,
    exerciseId: string | null,
    dates: Date[],
    excludedIds: string[] = [],
  ) {
    // Lessons have no exercise, so any number of them may share a time.
    if (!exerciseId || !dates.length) return;
    const taken = await tx.scheduledExercise.findMany({
      where: {
        dogId,
        exerciseId,
        deletedAt: null,
        id: { notIn: excludedIds },
        startsAt: { in: dates },
      },
      select: { id: true, startsAt: true },
    });
    if (
      firstTakenTime(
        dates,
        taken.map((item) => item.startsAt),
      )
    )
      throw duplicateTime();
  }

  /** The unique index checks each UPDATE, not the end of the transaction, so
   * rows rewritten one by one could briefly land on a time another row of the
   * same batch still holds. Soft-deleted rows are outside the index: hide the
   * batch first, then every write sets its final deletedAt. */
  private async setAside(tx: Prisma.TransactionClient, ids: string[]) {
    if (ids.length > 1)
      await tx.scheduledExercise.updateMany({
        where: { id: { in: ids } },
        data: { deletedAt: new Date() },
      });
  }

  /** setAside for a move: the rows were read earlier in the transaction, so
   * one deleted or completed since must not come back with the move. Only
   * live planned rows are set aside; any missing row rolls the move back. */
  private async setAsideLive(tx: Prisma.TransactionClient, ids: string[]) {
    const { count } = await tx.scheduledExercise.updateMany({
      where: { id: { in: ids }, deletedAt: null, completedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count !== ids.length)
      throw new ConflictException(
        "The exercise changed in the meantime, try again",
      );
  }

  /** Undo brings rows back to their earlier times; a time taken since then,
   * by a planned or a completed session, blocks it like any other write. */
  private async assertRestorable(
    tx: Prisma.TransactionClient,
    batch: {
      item: ScheduledExercise;
      previous: {
        startsAt?: string;
        deletedAt?: string | null;
        created?: true;
      };
    }[],
  ) {
    const excludedIds = batch.map(({ item }) => item.id);
    const groups = new Map<
      string,
      { dogId: string; exerciseId: string | null; dates: Date[] }
    >();
    for (const { item, previous } of batch) {
      if (previous.created || previous.deletedAt) continue;
      const key = `${item.dogId}:${item.exerciseId}`;
      const group = groups.get(key) ?? {
        dogId: item.dogId,
        exerciseId: item.exerciseId,
        dates: [],
      };
      group.dates.push(
        previous.startsAt ? new Date(previous.startsAt) : item.startsAt,
      );
      groups.set(key, group);
    }
    for (const { dogId, exerciseId, dates } of groups.values())
      await this.assertFreeTimes(tx, dogId, exerciseId, dates, excludedIds);
  }
  async scheduleLesson(
    userId: string,
    input: Omit<ScheduleInput, "exercises"> & {
      startsAt: string;
      durationMinutes: number;
      repeat?: RepeatInput;
    },
  ) {
    this.validateDate(input.startsAt, input.timeZone);
    await assertDogAccess(this.prisma, userId, input.dogId);
    const dog = await this.prisma.dog.findFirst({
      where: { id: input.dogId, userId, archivedAt: null },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    if (input.repeat)
      return this.prisma.$transaction(async (tx) => {
        const startsAt = new Date(input.startsAt);
        const { dates, until, time } = recurrenceDates(
          startsAt,
          input.repeat!,
          input.timeZone,
        );
        const series = await tx.exerciseSeries.create({
          data: {
            dogId: dog.id,
            ...input.repeat!,
            until,
            time,
            timeZone: input.timeZone,
            startsAt,
            durationMinutes: input.durationMinutes,
          },
        });
        const created = await tx.scheduledExercise.createMany({
          data: dates.map((date) => ({
            kind: "lesson",
            dogId: dog.id,
            startsAt: date,
            durationMinutes: input.durationMinutes,
            seriesId: series.id,
          })),
        });
        await recordAnalyticsEvent(
          tx,
          userId,
          "lesson_scheduled",
          created.count,
        );
        return created;
      });
    return this.prisma.$transaction(async (tx) => {
      const lesson = await tx.scheduledExercise.create({
        data: {
          kind: "lesson",
          dogId: dog.id,
          startsAt: new Date(input.startsAt),
          durationMinutes: input.durationMinutes,
        },
        select: { id: true },
      });
      await recordAnalyticsEvent(tx, userId, "lesson_scheduled");
      return lesson;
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
      if (lesson && (result.rating !== undefined || result.note !== undefined))
        throw new BadRequestException("A lesson has no rating or note");
      if (!lesson && result.rating === undefined)
        throw new BadRequestException("Rate the exercise from 1 to 5");
      // Editing a saved result is not new activity. Saving a reopened result
      // again counts as a new save; metrics count users, not saves.
      if (!event.completedAt)
        await recordAnalyticsEvent(
          tx,
          userId,
          lesson ? "lesson_completed" : "result_saved",
        );
      if (
        event.totalAttempts === null &&
        typeof result.totalAttempts === "number"
      )
        await recordAnalyticsEvent(tx, userId, "clicker_used");
      return tx.scheduledExercise.update({
        select: sessionResultSelect,
        where: { id },
        data: {
          rating: result.rating ?? null,
          note: result.note?.trim() || null,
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
    input: {
      startsAt: string;
      durationMinutes: number;
      timeZone: string;
      repeat?: RepeatInput | null;
      scope?: "single" | "following";
    },
  ) {
    this.validateDate(input.startsAt, input.timeZone);
    const startsAt = new Date(input.startsAt);
    const write = this.prisma.$transaction(async (tx) => {
      const event = await this.owned(tx, userId, id);
      if (event.completedAt)
        throw new ConflictException({
          code: "completed",
          message: "Completed exercises cannot be moved",
        });
      const series = event.seriesId
        ? await tx.exerciseSeries.findUnique({ where: { id: event.seriesId } })
        : null;
      const ruleChanged =
        input.repeat !== undefined &&
        (input.repeat === null
          ? !!series
          : !series ||
            [...input.repeat.days].sort((a, b) => a - b).join() !==
              [...series.days].sort((a, b) => a - b).join() ||
            input.repeat.endType !== series.endType ||
            (input.repeat.endType === "weeks"
              ? input.repeat.weeks !== series.weeks
              : input.repeat.until !== series.until));
      if (ruleChanged || (series && input.scope === "following")) {
        return this.moveFollowing(tx, event, input, series, ruleChanged);
      }
      await this.assertFreeTimes(
        tx,
        event.dogId,
        event.exerciseId,
        [startsAt],
        [id],
      );
      return tx.scheduledExercise.update({
        select: sessionResultSelect,
        where: { id },
        data: {
          startsAt,
          durationMinutes: input.durationMinutes,
          undoToken: null,
          undoState: Prisma.DbNull,
        },
      });
    });
    return conflictOnDuplicate(write);
  }

  private async moveFollowing(
    tx: Prisma.TransactionClient,
    event: ScheduledExercise,
    input: {
      startsAt: string;
      durationMinutes: number;
      timeZone: string;
      repeat?: RepeatInput | null;
    },
    series: {
      id: string;
      days: number[];
      endType: string;
      weeks: number;
      until: string;
      timeZone: string;
    } | null,
    ruleChanged: boolean,
  ) {
    const startsAt = new Date(input.startsAt);
    const events = series
      ? await tx.scheduledExercise.findMany({
          where: {
            seriesId: series.id,
            completedAt: null,
            deletedAt: null,
            startsAt: { gte: event.startsAt },
          },
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        })
      : [event];
    const token = randomUUID();
    const undoIds = events.map((item) => item.id);
    if (input.repeat === null) {
      await this.checkOccurrenceDates(
        tx,
        event,
        events,
        [startsAt],
        input.timeZone,
      );
      const seriesUndo = series
        ? await this.truncateSeries(tx, series, event.startsAt)
        : undefined;
      await this.setAsideLive(tx, undoIds);
      for (const item of events)
        await tx.scheduledExercise.update({
          where: { id: item.id },
          data: {
            ...(item.id === event.id
              ? {
                  startsAt,
                  durationMinutes: input.durationMinutes,
                  seriesId: null,
                  deletedAt: null,
                }
              : { deletedAt: new Date() }),
            undoToken: token,
            undoState: this.snapshot(
              item,
              item.id === event.id ? { seriesUndo, undoIds } : undefined,
            ),
          },
        });
      return { token, count: Math.max(0, events.length - 1) };
    }
    if (!ruleChanged && series) {
      const dayOf = localDayOf(input.timeZone);
      const delta = Math.round(
        (Date.parse(dayOf(startsAt)) - Date.parse(dayOf(event.startsAt))) /
          86400000,
      );
      const time = localTimeOf(startsAt, input.timeZone);
      const dates = events.map((item) =>
        atLocalTime(
          shiftDay(dayOf(item.startsAt), delta),
          time,
          input.timeZone,
        ),
      );
      await this.checkOccurrenceDates(tx, event, events, dates, input.timeZone);
      const next = await tx.exerciseSeries.create({
        data: {
          dogId: event.dogId,
          days: series.days.map(
            (day) => ((((day - 1 + delta) % 7) + 7) % 7) + 1,
          ),
          endType: series.endType,
          weeks: series.weeks,
          until: shiftDay(series.until, delta),
          time,
          timeZone: input.timeZone,
          startsAt,
          durationMinutes: input.durationMinutes,
        },
      });
      const seriesUndo = await this.truncateSeries(tx, series, event.startsAt);
      await this.setAsideLive(tx, undoIds);
      for (const [index, item] of events.entries())
        await tx.scheduledExercise.update({
          where: { id: item.id },
          data: {
            startsAt: dates[index]!,
            seriesId: next.id,
            durationMinutes: input.durationMinutes,
            deletedAt: null,
            undoToken: token,
            undoState: this.snapshot(
              item,
              item.id === event.id ? { seriesUndo, undoIds } : undefined,
            ),
          },
        });
      return { token, count: events.length };
    }
    const repeat = input.repeat!;
    const generated = recurrenceDates(
      startsAt,
      repeat,
      input.timeZone,
      series?.endType === "weeks" &&
        repeat.endType === "weeks" &&
        repeat.weeks === series.weeks
        ? series.until
        : undefined,
    );
    const { until, time } = generated;
    const dates = await this.checkOccurrenceDates(
      tx,
      event,
      events,
      generated.dates,
      input.timeZone,
      true,
    );
    // Split the rule, leaving previous and completed occurrences linked to their
    // original rule. Reuse unfinished rows to preserve their videos and notes.
    const next = await tx.exerciseSeries.create({
      data: {
        ...repeat,
        dogId: event.dogId,
        until,
        time,
        timeZone: input.timeZone,
        startsAt,
        durationMinutes: input.durationMinutes,
      },
    });
    const seriesUndo = series
      ? await this.truncateSeries(tx, series, event.startsAt)
      : undefined;
    // Keep media and notes on their original local day. Only the selected row
    // follows the explicitly edited date; new weekdays get new occurrences.
    const dayOf = localDayOf(input.timeZone);
    const retained = new Map<string, Date>([[event.id, dates[0]!]]);
    const availableByDay = new Map(
      events
        .filter((item) => item.id !== event.id)
        .map((item) => [dayOf(item.startsAt), item]),
    );
    const additions: { id: string; date: Date }[] = [];
    for (const date of dates.slice(1)) {
      const day = dayOf(date);
      const item = availableByDay.get(day);
      if (item) {
        retained.set(item.id, date);
        availableByDay.delete(day);
      } else additions.push({ id: randomUUID(), date });
    }
    await this.setAsideLive(
      tx,
      events.map(({ id }) => id),
    );
    undoIds.push(...additions.map(({ id }) => id));
    for (const item of events) {
      const date = retained.get(item.id);
      await tx.scheduledExercise.update({
        where: { id: item.id },
        data: {
          ...(date
            ? {
                startsAt: date,
                durationMinutes: input.durationMinutes,
                seriesId: next.id,
                deletedAt: null,
              }
            : { deletedAt: new Date() }),
          undoToken: token,
          undoState: this.snapshot(
            item,
            item.id === event.id ? { seriesUndo, undoIds } : undefined,
          ),
        },
      });
    }
    for (const { id, date } of additions)
      await tx.scheduledExercise.create({
        data: {
          id,
          dogId: event.dogId,
          exerciseId: event.exerciseId,
          kind: event.kind,
          startsAt: date,
          durationMinutes: input.durationMinutes,
          seriesId: next.id,
          undoToken: token,
          undoState: { created: true },
        },
      });
    return { token, count: dates.length };
  }

  private async truncateSeries(
    tx: Prisma.TransactionClient,
    series: { id: string; until: string; timeZone: string },
    startsAt: Date,
  ) {
    await tx.exerciseSeries.update({
      where: { id: series.id },
      data: { until: shiftDay(localDayOf(series.timeZone)(startsAt), -1) },
    });
    return { id: series.id, until: series.until };
  }

  /** Checks the new occurrence times before writing any rows. Completed
   * sessions in the same series survive rule regeneration and already are
   * that day's occurrence, so the regenerated date for that day is dropped. */
  private async checkOccurrenceDates(
    tx: Prisma.TransactionClient,
    event: ScheduledExercise,
    changing: ScheduledExercise[],
    dates: Date[],
    timeZone: string,
    preserveCompleted = false,
  ) {
    if (event.kind === "lesson" || !dates.length) return dates;
    const excludedIds = changing.map((item) => item.id);
    let kept = dates;
    if (preserveCompleted && event.seriesId) {
      // 26 hours either side covers DST days.
      const completed = await tx.scheduledExercise.findMany({
        where: {
          seriesId: event.seriesId,
          completedAt: { not: null },
          deletedAt: null,
          id: { notIn: excludedIds },
          startsAt: {
            gt: new Date(Math.min(...dates.map(Number)) - 26 * 3600000),
            lt: new Date(Math.max(...dates.map(Number)) + 26 * 3600000),
          },
        },
        select: { startsAt: true },
      });
      const dayOf = localDayOf(timeZone);
      const done = new Set(completed.map((item) => dayOf(item.startsAt)));
      kept = dates.filter(
        (date, index) => index === 0 || !done.has(dayOf(date)),
      );
    }
    await this.assertFreeTimes(
      tx,
      event.dogId,
      event.exerciseId,
      kept,
      excludedIds,
    );
    return kept;
  }

  private snapshot(
    event: ScheduledExercise,
    metadata?: {
      seriesUndo?: { id: string; until: string };
      undoIds?: string[];
    },
  ) {
    return {
      startsAt: event.startsAt.toISOString(),
      durationMinutes: event.durationMinutes,
      seriesId: event.seriesId ?? null,
      rating: event.rating,
      successfulAttempts: event.successfulAttempts ?? null,
      totalAttempts: event.totalAttempts ?? null,
      elapsedSeconds: event.elapsedSeconds ?? null,
      note: event.note,
      completedAt: event.completedAt?.toISOString() ?? null,
      deletedAt: event.deletedAt?.toISOString() ?? null,
      ...(metadata?.seriesUndo ? { seriesUndo: metadata.seriesUndo } : {}),
      ...(metadata?.undoIds ? { undoIds: metadata.undoIds } : {}),
    };
  }

  discard(
    userId: string,
    id: string,
    action: "delete" | "reopen",
    scope: "single" | "following" = "single",
  ) {
    // Reopening or restoring can land on a time taken since.
    return conflictOnDuplicate(
      this.prisma.$transaction(async (tx) => {
        const event = await this.owned(tx, userId, id);
        if (action === "reopen" && !event.completedAt)
          throw new ConflictException("Exercise is not completed");
        if (action === "reopen")
          await this.assertFreeTimes(
            tx,
            event.dogId,
            event.exerciseId,
            [event.startsAt],
            [event.id],
          );
        const token = randomUUID();
        const events =
          action === "delete" && scope === "following" && event.seriesId
            ? await tx.scheduledExercise.findMany({
                where: {
                  seriesId: event.seriesId,
                  completedAt: null,
                  deletedAt: null,
                  startsAt: { gte: event.startsAt },
                },
              })
            : [event];
        const series =
          action === "delete" && scope === "following" && event.seriesId
            ? await tx.exerciseSeries.findUnique({
                where: { id: event.seriesId },
              })
            : null;
        const seriesUndo = series
          ? await this.truncateSeries(tx, series, event.startsAt)
          : undefined;
        for (const item of events)
          await tx.scheduledExercise.update({
            where: { id: item.id },
            data: {
              ...(action === "delete"
                ? { deletedAt: new Date() }
                : {
                    rating: null,
                    note: null,
                    completedAt: null,
                    successfulAttempts: null,
                    totalAttempts: null,
                    elapsedSeconds: null,
                  }),
              undoToken: token,
              undoState: this.snapshot(
                item,
                item.id === event.id && seriesUndo
                  ? { seriesUndo, undoIds: events.map(({ id }) => id) }
                  : undefined,
              ),
            },
          });
        return { token, count: events.length };
      }),
    );
  }

  undo(userId: string, id: string, token: string) {
    return conflictOnDuplicate(
      this.prisma.$transaction(async (tx) => {
        const event = await this.owned(tx, userId, id, true);
        const events = await tx.scheduledExercise.findMany({
          where: {
            undoToken: token,
            dog: { userId, archivedAt: null },
          },
        });
        const anchorMatches = event.undoToken === token && !!event.undoState;
        const undoIds = (
          event.undoState as ReturnType<EventsService["snapshot"]> | null
        )?.undoIds;
        if (
          !anchorMatches ||
          (undoIds &&
            (events.length !== undoIds.length ||
              events.some((item) => !undoIds.includes(item.id))))
        )
          throw new ConflictException("This action can no longer be undone");
        // The anchor can be retained when stopping repetition; all changed rows
        // carry the same token, so one undo restores the entire operation.
        const batch = (events.length ? events : [event]).map((item) => {
          if (!item.undoState)
            throw new ConflictException("This action can no longer be undone");
          return {
            item,
            previous: item.undoState as ReturnType<
              EventsService["snapshot"]
            > & {
              created?: true;
            },
          };
        });
        await this.assertRestorable(tx, batch);
        await this.setAside(
          tx,
          batch.map(({ item }) => item.id),
        );
        for (const { item, previous } of batch) {
          const { count } = await tx.scheduledExercise.updateMany({
            where: { id: item.id, undoToken: token },
            data: previous.created
              ? {
                  deletedAt: new Date(),
                  undoToken: null,
                  undoState: Prisma.DbNull,
                }
              : {
                  ...(previous.startsAt
                    ? {
                        startsAt: new Date(previous.startsAt),
                        durationMinutes: previous.durationMinutes,
                        seriesId: previous.seriesId,
                      }
                    : {}),
                  rating: previous.rating,
                  successfulAttempts: previous.successfulAttempts ?? null,
                  totalAttempts: previous.totalAttempts ?? null,
                  elapsedSeconds: previous.elapsedSeconds ?? null,
                  note: previous.note,
                  completedAt: previous.completedAt
                    ? new Date(previous.completedAt)
                    : null,
                  deletedAt: previous.deletedAt
                    ? new Date(previous.deletedAt)
                    : null,
                  undoToken: null,
                  undoState: Prisma.DbNull,
                },
          });
          if (!count)
            throw new ConflictException("This action can no longer be undone");
          if (previous.seriesUndo)
            await tx.exerciseSeries.update({
              where: { id: previous.seriesUndo.id },
              data: { until: previous.seriesUndo.until },
            });
        }
        return { restored: true };
      }),
    );
  }
}
