import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { calendarEventSelect } from "@/core/prisma/scheduled-exercise.select";
import { UNDO_WINDOW_MS } from "@/shared/domain/undo-window";
import { EventsService } from "./events.service";

describe("exercise scheduling", () => {
  const prisma = mockDeep<PrismaService>();
  const service = new EventsService(prisma);
  const input = {
    dogId: "dog-a",
    timeZone: "Europe/Prague",
    exercises: [
      {
        exerciseId: "exercise-a",
        startsAt: "2099-10-25T07:15:00.000Z",
        durationMinutes: 10,
      },
    ],
  };
  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (callback: unknown) =>
      (callback as (tx: unknown) => Promise<unknown>)(prisma),
    );
    prisma.dog.findFirst.mockResolvedValue({ id: "dog-a" } as never);
    prisma.dogExercise.count.mockResolvedValue(1);
    prisma.dogExercise.findMany.mockResolvedValue([]);
    prisma.video.findMany.mockResolvedValue([]);
    prisma.scheduledExercise.findMany.mockResolvedValue([]);
    prisma.scheduledExercise.createMany.mockResolvedValue({ count: 1 });
  });
  it("checks ownership and saves the whole batch in a transaction", async () => {
    await expect(service.schedule("user-a", input)).resolves.toEqual({
      count: 1,
    });
    expect(prisma.analyticsEvent.createMany).toHaveBeenCalledWith({
      data: [{ type: "exercise_scheduled", actorHash: expect.any(String) }],
    });
    expect(prisma.dog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "dog-a", userId: "user-a", archivedAt: null },
      }),
    );
    expect(prisma.dogExercise.count).toHaveBeenCalledWith({
      where: {
        dogId: "dog-a",
        exerciseId: { in: ["exercise-a"] },
        status: "in_progress",
        dogGoal: {
          status: "in_progress",
          goal: { discipline: { userId: "user-a" } },
        },
      },
    });
    expect(prisma.scheduledExercise.createMany).toHaveBeenCalledWith({
      data: [
        {
          dogId: "dog-a",
          exerciseId: "exercise-a",
          startsAt: new Date(input.exercises[0]!.startsAt),
          durationMinutes: 10,
        },
      ],
    });
  });
  it("rejects scheduling an exercise at a time the dog already has it", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { id: "existing", startsAt: new Date(input.exercises[0]!.startsAt) },
    ] as never);
    await expect(service.schedule("user-a", input)).rejects.toMatchObject({
      status: 409,
      response: { code: "duplicateTime" },
    });
    expect(prisma.scheduledExercise.createMany).not.toHaveBeenCalled();
  });
  it("schedules the same exercise in the morning and the evening of one day", async () => {
    const evening = {
      ...input.exercises[0]!,
      startsAt: "2099-10-25T17:00:00.000Z",
    };
    await service.schedule("user-a", {
      ...input,
      exercises: [...input.exercises, evening],
    });
    expect(prisma.scheduledExercise.createMany).toHaveBeenCalledOnce();
    await expect(
      service.schedule("user-a", {
        ...input,
        exercises: [...input.exercises, input.exercises[0]!],
      }),
    ).rejects.toMatchObject({ response: { code: "duplicateTime" } });
  });
  it("rejects another handler’s dog without writing", async () => {
    prisma.dog.findFirst.mockResolvedValue(null);
    await expect(service.schedule("user-b", input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.scheduledExercise.createMany).not.toHaveBeenCalled();
  });
  it("rejects the entire batch when an exercise is unassigned, paused, mastered or its goal is not in progress", async () => {
    prisma.dogExercise.count.mockResolvedValue(0);
    await expect(service.schedule("user-a", input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.scheduledExercise.createMany).not.toHaveBeenCalled();
  });
  it("rejects a past date in any row before saving the batch", async () => {
    await expect(
      service.schedule("user-a", {
        ...input,
        exercises: [
          ...input.exercises,
          { ...input.exercises[0]!, startsAt: "2000-01-01T08:00:00Z" },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it.each([
    { from: "2026-11-01T00:00:00Z", to: "2026-10-01T00:00:00Z" },
    { from: "2026-01-01T00:00:00Z", to: "2026-12-01T00:00:00Z" },
  ])("rejects invalid or unbounded calendar ranges", (range) => {
    expect(() => service.list("user-a", range)).toThrow(BadRequestException);
    expect(prisma.scheduledExercise.findMany).not.toHaveBeenCalled();
  });
  it("only lists the current handler’s active dogs", async () => {
    await service.list("user-a", {
      from: "2026-10-01T00:00:00Z",
      to: "2026-11-01T00:00:00Z",
    });
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          dog: { userId: "user-a", archivedAt: null },
          deletedAt: null,
          OR: [
            {
              completedAt: {
                gte: new Date("2026-10-01T00:00:00Z"),
                lt: new Date("2026-11-01T00:00:00Z"),
              },
            },
            {
              completedAt: null,
              startsAt: {
                gte: new Date("2026-10-01T00:00:00Z"),
                lt: new Date("2026-11-01T00:00:00Z"),
              },
            },
          ],
        },
        select: calendarEventSelect,
      }),
    );
  });
  it("keeps trainings of paused exercises in the calendar and marks them", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { id: "a", dogId: "dog-a", exerciseId: "paused", rating: 4, note: "ok" },
      { id: "b", dogId: "dog-a", exerciseId: "active" },
    ] as never);
    prisma.dogExercise.findMany.mockResolvedValue([
      { dogId: "dog-a", exerciseId: "paused" },
    ] as never);
    await expect(
      service.list("user-a", {
        from: "2026-10-01T00:00:00Z",
        to: "2026-11-01T00:00:00Z",
      }),
    ).resolves.toEqual([
      expect.objectContaining({ id: "a", rating: 4, note: "ok", paused: true }),
      expect.objectContaining({ id: "b", paused: false }),
    ]);
  });
  it("marks trainings that have a video", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { id: "a", dogId: "dog-a", exerciseId: "e1" },
      { id: "b", dogId: "dog-a", exerciseId: "e1" },
    ] as never);
    prisma.video.findMany.mockResolvedValue([
      { sessionId: "b", dogId: "dog-a" },
    ] as never);
    await expect(
      service.list("user-a", {
        from: "2026-10-01T00:00:00Z",
        to: "2026-11-01T00:00:00Z",
      }),
    ).resolves.toEqual([
      expect.objectContaining({ id: "a", hasVideo: false }),
      expect.objectContaining({ id: "b", hasVideo: true }),
    ]);
  });
  it("lists lessons with a trainer as never paused without looking them up", async () => {
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { id: "lesson", kind: "lesson", dogId: "dog-a", exerciseId: null },
    ] as never);
    await expect(
      service.list("user-a", {
        from: "2026-10-01T00:00:00Z",
        to: "2026-11-01T00:00:00Z",
      }),
    ).resolves.toEqual([
      expect.objectContaining({ id: "lesson", paused: false }),
    ]);
    expect(prisma.dogExercise.findMany).not.toHaveBeenCalled();
  });
  describe("lesson with a trainer", () => {
    const lesson = {
      dogId: "dog-a",
      timeZone: "Europe/Prague",
      startsAt: "2099-10-25T15:00:00.000Z",
      durationMinutes: 60,
    };
    it("saves a dog, time and duration only", async () => {
      prisma.scheduledExercise.create.mockResolvedValue({ id: "l" } as never);
      await expect(service.scheduleLesson("user-a", lesson)).resolves.toEqual({
        id: "l",
      });
      expect(prisma.dog.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "dog-a", userId: "user-a", archivedAt: null },
        }),
      );
      expect(prisma.scheduledExercise.create).toHaveBeenCalledWith({
        data: {
          kind: "lesson",
          dogId: "dog-a",
          startsAt: new Date(lesson.startsAt),
          durationMinutes: 60,
        },
        select: { id: true },
      });
      expect(prisma.analyticsEvent.createMany).toHaveBeenCalledWith({
        data: [{ type: "lesson_scheduled", actorHash: expect.any(String) }],
      });
    });
    it("rejects another handler’s or an archived dog", async () => {
      prisma.dog.findFirst.mockResolvedValue(null);
      await expect(
        service.scheduleLesson("user-b", lesson),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.scheduledExercise.create).not.toHaveBeenCalled();
    });
    it("rejects a past date", async () => {
      await expect(
        service.scheduleLesson("user-a", {
          ...lesson,
          startsAt: "2000-01-01T08:00:00Z",
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.scheduledExercise.create).not.toHaveBeenCalled();
    });
  });
  it("offers paused goals and exercises read-only, without completed goals or mastered exercises", async () => {
    prisma.dogGoal.findMany.mockResolvedValue([
      {
        status: "paused",
        goal: {
          id: "g1",
          name: "Recall",
          discipline: { id: "d1", name: "Ob" },
        },
        exercises: [
          { status: "in_progress", exercise: { id: "e1", name: "5 m" } },
        ],
      },
    ] as never);
    await expect(service.exercises("user-a", "dog-a")).resolves.toEqual([
      {
        id: "e1",
        name: "5 m",
        status: "in_progress",
        goalId: "g1",
        goalName: "Recall",
        goalStatus: "paused",
        disciplineId: "d1",
        disciplineName: "Ob",
      },
    ]);
    expect(prisma.dogGoal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          dogId: "dog-a",
          status: { not: "completed" },
          goal: { discipline: { userId: "user-a" } },
        },
        include: expect.objectContaining({
          exercises: expect.objectContaining({
            where: { status: { not: "mastered" } },
          }),
        }),
      }),
    );
  });
});

describe("scheduled exercise actions", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const prisma = mockDeep<PrismaService>();
  const service = new EventsService(prisma);
  const now = new Date("2026-10-24T12:00:00Z");
  const event = {
    id: "event-a",
    seriesId: null,
    kind: "exercise" as const,
    dogId: "dog-a",
    exerciseId: "exercise-a",
    startsAt: new Date("2026-10-25T08:00:00Z"),
    durationMinutes: 10,
    createdAt: now,
    rating: null,
    successfulAttempts: null,
    totalAttempts: null,
    elapsedSeconds: null,
    note: null,
    completedAt: null,
    deletedAt: null,
    undoToken: null,
    undoState: null,
  };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    prisma.$transaction.mockImplementation(async (callback: unknown) =>
      (callback as (tx: unknown) => Promise<unknown>)(prisma),
    );
    prisma.scheduledExercise.findFirst.mockResolvedValue(event);
    prisma.scheduledExercise.findMany.mockResolvedValue([]);
    prisma.scheduledExercise.updateMany.mockResolvedValue({ count: 1 });
  });
  it("saves measured attempts without changing the planned duration", async () => {
    await service.complete("user-a", event.id, {
      rating: 4,
      successfulAttempts: 7,
      totalAttempts: 10,
      elapsedSeconds: 272,
    });
    expect(prisma.scheduledExercise.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          successfulAttempts: 7,
          totalAttempts: 10,
          elapsedSeconds: 272,
        }),
      }),
    );
    expect(
      prisma.scheduledExercise.update.mock.calls[0]![0].data,
    ).not.toHaveProperty("durationMinutes");
  });
  it.each([
    { successfulAttempts: 2, totalAttempts: 1, elapsedSeconds: 2 },
    { successfulAttempts: 1 },
    { successfulAttempts: null, totalAttempts: 1, elapsedSeconds: 2 },
  ])("rejects inconsistent measured results: %s", async (measurement) => {
    await expect(
      service.complete("user-a", event.id, { rating: 4, ...measurement }),
    ).rejects.toThrow();
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });
  it("attributes early completion to today and overdue completion to its scheduled date", async () => {
    await service.complete("user-a", event.id, {
      rating: 4,
      note: " Great work ",
    });
    expect(prisma.scheduledExercise.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          completedAt: now,
          rating: 4,
          note: "Great work",
        }),
      }),
    );
    const past = new Date("2026-10-20T08:00:00Z");
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      startsAt: past,
    });
    await service.complete("user-a", event.id, { rating: 5, note: " " });
    expect(prisma.scheduledExercise.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ completedAt: past, note: null }),
      }),
    );
  });
  it("keeps the saved note when a result edit leaves it out", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt: new Date("2026-10-22T08:00Z"),
      note: "Keep me",
    });
    await service.complete("user-a", event.id, { rating: 2 });
    const [args] = prisma.scheduledExercise.update.mock.lastCall!;
    expect(args.data).not.toHaveProperty("note");
  });
  it("keeps the completion date when editing a result", async () => {
    const completedAt = new Date("2026-10-22T08:00Z");
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt,
      rating: 3,
    });
    await service.complete("user-a", event.id, { rating: 5, note: "Updated" });
    expect(prisma.scheduledExercise.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ completedAt, rating: 5 }),
      }),
    );
  });
  const recorded = () =>
    prisma.analyticsEvent.createMany.mock.calls.map(
      ([args]) => (args!.data as { type: string }[])[0]!.type,
    );

  it("does not count editing a saved result or lesson as new activity", async () => {
    await service.complete("user-a", event.id, { rating: 4 });
    expect(recorded()).toEqual(["result_saved"]);
    // Editing a saved result is not new activity.
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt: now,
      rating: 4,
    });
    await service.complete("user-a", event.id, { rating: 5 });
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      kind: "lesson" as const,
      exerciseId: null,
    });
    await service.complete("user-a", event.id, {});
    expect(recorded()).toEqual(["result_saved", "lesson_completed"]);
  });

  it("counts saving a reopened result as a new save", async () => {
    await service.complete("user-a", event.id, { rating: 4 });
    // Reopening clears the result, so the next save is recorded again.
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt: null,
      rating: null,
    });
    await service.complete("user-a", event.id, { rating: 5 });
    expect(recorded()).toEqual(["result_saved", "result_saved"]);
  });

  it("records clicker use when a measurement is first added", async () => {
    const measurement = {
      successfulAttempts: 3,
      totalAttempts: 5,
      elapsedSeconds: 60,
    };
    await service.complete("user-a", event.id, { rating: 4, ...measurement });
    expect(recorded()).toEqual(["result_saved", "clicker_used"]);
    // Re-saving a measured result does not count the clicker again.
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      ...measurement,
      completedAt: now,
      rating: 4,
    });
    await service.complete("user-a", event.id, { rating: 5, ...measurement });
    expect(recorded()).toHaveLength(2);
  });
  it.each(["delete", "reopen"] as const)(
    "saves a server-side snapshot for %s and restores it once",
    async (action) => {
      const completedAt = new Date("2026-10-22T08:00Z");
      prisma.scheduledExercise.findFirst.mockResolvedValue({
        ...event,
        completedAt,
        rating: 4,
        note: "Keep me",
      });
      const { token } = await service.discard("user-a", event.id, action);
      const snapshot = {
        startsAt: event.startsAt.toISOString(),
        durationMinutes: event.durationMinutes,
        seriesId: null,
        rating: 4,
        successfulAttempts: null,
        totalAttempts: null,
        elapsedSeconds: null,
        note: "Keep me",
        completedAt: completedAt.toISOString(),
        deletedAt: null,
      };
      expect(prisma.scheduledExercise.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            undoToken: token,
            undoState: { ...snapshot, undoneAt: expect.any(String) },
            ...(action === "reopen"
              ? { rating: null, note: null, completedAt: null }
              : { deletedAt: expect.any(Date) }),
          }),
        }),
      );
      prisma.scheduledExercise.findFirst.mockResolvedValue({
        ...event,
        undoToken: token,
        undoState: { ...snapshot, undoneAt: new Date().toISOString() },
      });
      await expect(service.undo("user-a", event.id, token)).resolves.toEqual({
        restored: true,
      });
      expect(prisma.scheduledExercise.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: event.id, undoToken: token },
          data: expect.objectContaining({
            rating: 4,
            note: "Keep me",
            completedAt,
            deletedAt: null,
            undoToken: null,
          }),
        }),
      );
      prisma.scheduledExercise.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.undo("user-a", event.id, token)).rejects.toThrow(
        "no longer be undone",
      );
    },
  );
  it("rejects an undo after the undo window", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      undoToken: "token",
      undoState: {
        rating: 4,
        completedAt: "2026-10-22T08:00:00.000Z",
        undoneAt: new Date(Date.now() - UNDO_WINDOW_MS - 1000).toISOString(),
      },
    });
    await expect(service.undo("user-a", event.id, "token")).rejects.toThrow(
      "no longer be undone",
    );
    expect(prisma.scheduledExercise.updateMany).not.toHaveBeenCalled();
  });
  it("rejects stale undo tokens", async () => {
    await expect(service.undo("user-a", event.id, "stale")).rejects.toThrow(
      "no longer be undone",
    );
    expect(prisma.scheduledExercise.updateMany).not.toHaveBeenCalled();
  });
  it("rejects past rescheduling dates in the handler’s timezone", async () => {
    await expect(
      service.move("user-a", event.id, {
        startsAt: "2000-01-01T08:00Z",
        durationMinutes: 10,
        timeZone: "Europe/Prague",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });
  it("reschedules unfinished exercises and rejects completed ones", async () => {
    const startsAt = "2099-01-01T08:00:00Z";
    await service.move("user-a", event.id, {
      startsAt,
      durationMinutes: 30,
      timeZone: "Europe/Prague",
    });
    expect(prisma.scheduledExercise.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          startsAt: new Date(startsAt),
          durationMinutes: 30,
        }),
      }),
    );
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt: now,
      rating: 5,
    });
    await expect(
      service.move("user-a", event.id, {
        startsAt,
        durationMinutes: 30,
        timeZone: "Europe/Prague",
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        code: "completed",
        message: "Completed exercises cannot be moved",
      },
    });
  });
  it("reschedules a missed unfinished exercise to today", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      startsAt: new Date("2026-10-23T08:00:00Z"),
    });
    await service.move("user-a", event.id, {
      startsAt: now.toISOString(),
      durationMinutes: 20,
      timeZone: "Europe/Prague",
    });
    expect(prisma.scheduledExercise.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: event.id },
        data: expect.objectContaining({ startsAt: now, durationMinutes: 20 }),
      }),
    );
  });
  it("rejects moving onto a time where the dog already has the same exercise, not just the same day", async () => {
    const move = (startsAt: string) =>
      service.move("user-a", event.id, {
        startsAt,
        durationMinutes: 10,
        timeZone: "Europe/Prague",
      });
    prisma.scheduledExercise.findMany.mockImplementation((async (args: {
      where: { startsAt: { in: Date[] } };
    }) =>
      args.where.startsAt.in.some(
        (date) => date.getTime() === Date.parse("2026-10-27T16:00:00Z"),
      )
        ? [{ id: "other", startsAt: new Date("2026-10-27T16:00:00Z") }]
        : []) as never);
    await expect(move("2026-10-27T16:00:00Z")).rejects.toMatchObject({
      status: 409,
      response: { code: "duplicateTime" },
    });
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith({
      where: {
        dogId: event.dogId,
        exerciseId: event.exerciseId,
        deletedAt: null,
        id: { notIn: [event.id] },
        startsAt: { in: [new Date("2026-10-27T16:00:00Z")] },
      },
      select: { id: true, startsAt: true },
    });
    // Later the same day is fine.
    await move("2026-10-27T18:00:00Z");
    expect(prisma.scheduledExercise.update).toHaveBeenCalledOnce();
  });
  const uniqueViolation = (index: string) => ({
    code: "P2002",
    meta: { driverAdapterError: { cause: { constraint: { index } } } },
  });
  const moveTo2099 = () =>
    service.move("user-a", event.id, {
      startsAt: "2099-01-01T08:00:00Z",
      durationMinutes: 10,
      timeZone: "Europe/Prague",
    });
  it("answers a concurrent duplicate caught by the unique index with the same 409", async () => {
    prisma.scheduledExercise.update.mockRejectedValue(
      uniqueViolation("scheduled_exercise_dog_exercise_starts_at_key"),
    );
    await expect(moveTo2099()).rejects.toMatchObject({
      status: 409,
      response: { code: "duplicateTime" },
    });
  });
  it("keeps other unique violations as they are", async () => {
    const other = uniqueViolation("exercise_series_pkey");
    prisma.scheduledExercise.update.mockRejectedValue(other);
    await expect(moveTo2099()).rejects.toBe(other);
  });
  it("refuses to reopen a session whose time another copy holds", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      completedAt: event.startsAt,
      rating: 4,
    });
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { id: "copy", startsAt: event.startsAt } as never,
    ]);
    await expect(
      service.discard("user-a", event.id, "reopen"),
    ).rejects.toMatchObject({ response: { code: "duplicateTime" } });
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { notIn: [event.id] } }),
      }),
    );
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });
  it("completes a lesson without a rating and rejects rating one", async () => {
    const lesson = { ...event, kind: "lesson" as const, exerciseId: null };
    prisma.scheduledExercise.findFirst.mockResolvedValue(lesson);
    await service.complete("user-a", event.id, {});
    expect(prisma.scheduledExercise.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          completedAt: now,
          rating: null,
        }),
      }),
    );
    await expect(
      service.complete("user-a", event.id, { rating: 4 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.complete("user-a", event.id, { note: "ok" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.scheduledExercise.update).toHaveBeenCalledOnce();
  });
  it("still requires a rating to complete an exercise", async () => {
    await expect(
      service.complete("user-a", event.id, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });
  it("moves a lesson onto a day that already has another lesson", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      ...event,
      kind: "lesson",
      exerciseId: null,
    });
    await service.move("user-a", event.id, {
      startsAt: "2099-01-01T08:00:00Z",
      durationMinutes: 60,
      timeZone: "Europe/Prague",
    });
    expect(prisma.scheduledExercise.findMany).not.toHaveBeenCalled();
    expect(prisma.scheduledExercise.update).toHaveBeenCalledOnce();
  });
  it.each(["complete", "move", "delete", "reopen", "undo"])(
    "does not allow %s on another handler’s event",
    async (action) => {
      prisma.scheduledExercise.findFirst.mockResolvedValue(null);
      const request =
        action === "complete"
          ? service.complete("other", event.id, { rating: 4 })
          : action === "move"
            ? service.move("other", event.id, {
                startsAt: "2099-01-01T08:00Z",
                durationMinutes: 10,
                timeZone: "UTC",
              })
            : action === "undo"
              ? service.undo("other", event.id, "token")
              : service.discard(
                  "other",
                  event.id,
                  action as "delete" | "reopen",
                );
      await expect(request).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.scheduledExercise.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: event.id,
            dog: { userId: "other", archivedAt: null },
          }),
        }),
      );
      expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
      expect(prisma.scheduledExercise.updateMany).not.toHaveBeenCalled();
    },
  );
});

// Existing feature scenarios run with Plus; Free boundaries are covered in subscription-access.spec.ts.
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  subscriptionAccess: async () => ({
    isPlus: true,
    activeDogId: null,
    needsDogChoice: false,
  }),
  assertDogAccess: async () => {},
  assertPlus: async () => {},
  lockSubscription: async () => {},
}));

describe("recurring occurrences", () => {
  const prisma = mockDeep<PrismaService>();
  const service = new EventsService(prisma);
  const anchor = {
    id: "anchor",
    seriesId: "series",
    kind: "exercise" as const,
    dogId: "dog",
    exerciseId: "exercise",
    startsAt: new Date("2099-06-10T08:00:00Z"),
    durationMinutes: 10,
    rating: null,
    successfulAttempts: null,
    totalAttempts: null,
    elapsedSeconds: null,
    note: null,
    completedAt: null,
    deletedAt: null,
    undoToken: null,
    undoState: null,
    createdAt: new Date("2099-06-01T00:00:00Z"),
  };
  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (callback: unknown) =>
      (callback as (tx: unknown) => Promise<unknown>)(prisma),
    );
    prisma.scheduledExercise.findFirst.mockResolvedValue(anchor);
    // Like the database, the time check never sees the rows being changed.
    const rows = [
      anchor,
      { ...anchor, id: "next", startsAt: new Date("2099-06-17T08:00:00Z") },
    ];
    prisma.scheduledExercise.findMany.mockImplementation(((args?: {
      where?: { id?: { notIn?: string[] } };
    }) =>
      Promise.resolve(
        rows.filter((row) => !args?.where?.id?.notIn?.includes(row.id)),
      )) as never);
    prisma.exerciseSeries.create.mockResolvedValue({
      id: "next-series",
    } as never);
    prisma.exerciseSeries.findUnique.mockResolvedValue({
      id: "series",
      dogId: "dog",
      days: [3],
      endType: "weeks",
      weeks: 4,
      until: "2099-07-07",
      timeZone: "Europe/Prague",
      time: "10:00:00",
      startsAt: anchor.startsAt,
      durationMinutes: 10,
    });
    // Every row the update names still matches, unless a test says otherwise.
    prisma.scheduledExercise.updateMany.mockImplementation(((args: {
      where: { id?: string | { in?: string[] } };
    }) =>
      Promise.resolve({
        count:
          typeof args.where.id === "object"
            ? (args.where.id.in?.length ?? 1)
            : 1,
      })) as never);
  });
  it("bulk deletion anchors the range at the selected occurrence and excludes completed/deleted rows", async () => {
    const result = await service.discard(
      "user",
      "anchor",
      "delete",
      "following",
    );
    expect(result.count).toBe(2);
    expect(prisma.exerciseSeries.update).toHaveBeenCalledWith({
      where: { id: "series" },
      data: { until: "2099-06-09" },
    });
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith({
      where: {
        seriesId: "series",
        startsAt: { gte: anchor.startsAt },
        completedAt: null,
        deletedAt: null,
      },
    });
    expect(
      prisma.scheduledExercise.update.mock.calls.map(
        ([args]) => args.data.undoToken,
      ),
    ).toEqual([result.token, result.token]);
  });
  it("one undo restores every row carrying the bulk token", async () => {
    const { token } = await service.discard(
      "user",
      "anchor",
      "delete",
      "following",
    );
    const saved = prisma.scheduledExercise.update.mock.calls.map(([args]) => ({
      ...anchor,
      id: args.where.id!,
      undoToken: token,
      undoState: args.data.undoState,
    }));
    prisma.scheduledExercise.findFirst.mockResolvedValue(saved[0] as never);
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce(saved as never)
      .mockResolvedValueOnce([]);
    await service.undo("user", "anchor", token);
    expect(prisma.exerciseSeries.update).toHaveBeenLastCalledWith({
      where: { id: "series" },
      data: { until: "2099-07-07" },
    });
    // The restored times are checked against everything outside the batch.
    expect(prisma.scheduledExercise.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { notIn: ["anchor", "next"] },
          startsAt: {
            in: [anchor.startsAt, new Date("2099-06-17T08:00:00Z")],
          },
        }),
      }),
    );
    // First the whole batch is set aside, then each row gets its old state.
    expect(
      prisma.scheduledExercise.updateMany.mock.calls.map(
        ([args]) => args.where?.id,
      ),
    ).toEqual([{ in: ["anchor", "next"] }, "anchor", "next"]);
  });
  it("undo refuses to restore a time taken since and changes nothing", async () => {
    const shifted = {
      ...anchor,
      startsAt: new Date("2099-06-11T08:00:00Z"),
      undoToken: "token",
      undoState: {
        startsAt: anchor.startsAt.toISOString(),
        durationMinutes: 10,
        seriesId: "series",
        deletedAt: null,
        completedAt: null,
        undoIds: ["anchor"],
        undoneAt: new Date().toISOString(),
      },
    };
    prisma.scheduledExercise.findFirst.mockResolvedValue(shifted as never);
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([shifted] as never)
      .mockResolvedValueOnce([
        { id: "copy", startsAt: anchor.startsAt },
      ] as never);
    await expect(service.undo("user", "anchor", "token")).rejects.toMatchObject(
      { response: { code: "duplicateTime" } },
    );
    expect(prisma.scheduledExercise.updateMany).not.toHaveBeenCalled();
  });
  it("moving following occurrences sets the batch aside before rewriting it", async () => {
    // Monday→Tuesday: the first row lands where the second row still is.
    await service.move("user", "anchor", {
      startsAt: "2099-06-17T08:00:00Z",
      durationMinutes: 10,
      timeZone: "Europe/Prague",
      scope: "following",
    });
    const setAside = prisma.scheduledExercise.updateMany.mock;
    expect(setAside.calls[0]![0]).toEqual({
      where: {
        id: { in: ["anchor", "next"] },
        deletedAt: null,
        completedAt: null,
      },
      data: { deletedAt: expect.any(Date) },
    });
    expect(setAside.invocationCallOrder[0]).toBeLessThan(
      prisma.scheduledExercise.update.mock.invocationCallOrder[0]!,
    );
    expect(
      prisma.scheduledExercise.update.mock.calls.map(([args]) => [
        args.where.id,
        args.data.startsAt,
        args.data.deletedAt,
      ]),
    ).toEqual([
      ["anchor", new Date("2099-06-17T08:00:00Z"), null],
      ["next", new Date("2099-06-24T08:00:00Z"), null],
    ]);
  });
  it("rolls a move back when an occurrence was deleted after it was read", async () => {
    // A single-occurrence delete committed between the read and the move.
    prisma.scheduledExercise.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      service.move("user", "anchor", {
        startsAt: "2099-06-17T08:00:00Z",
        durationMinutes: 10,
        timeZone: "Europe/Prague",
        scope: "following",
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });
  it("stopping recurrence retains the anchor and deletes only later incomplete rows with an undo token", async () => {
    const result = await service.move("user", "anchor", {
      startsAt: anchor.startsAt.toISOString(),
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      repeat: null,
    });
    expect(result).toEqual({ token: expect.any(String), count: 1 });
    const changes = prisma.scheduledExercise.update.mock.calls;
    expect(changes[0]![0].data).toEqual(
      expect.objectContaining({
        durationMinutes: 20,
        undoToken: expect.any(String),
      }),
    );
    expect(changes[0]![0].data.deletedAt).toBeNull();
    expect(changes[1]![0].data.deletedAt).toBeInstanceOf(Date);
  });
  it("changes following times while retaining each occurrence's date and identity", async () => {
    await service.move("user", "anchor", {
      startsAt: "2099-06-10T16:00:00Z",
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      scope: "following",
    });
    expect(
      prisma.scheduledExercise.update.mock.calls.map(([args]) => [
        args.where.id,
        args.data.startsAt,
      ]),
    ).toEqual([
      ["anchor", new Date("2099-06-10T16:00:00Z")],
      ["next", new Date("2099-06-17T16:00:00Z")],
    ]);
    expect(prisma.exerciseSeries.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        time: "18:00:00",
        durationMinutes: 20,
        until: "2099-07-07",
        days: [3],
      }),
    });
  });
  it("rejects collisions outside the edited tail before changing any rows", async () => {
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([anchor])
      .mockResolvedValueOnce([{ ...anchor, id: "outside", seriesId: null }]);
    await expect(
      service.move("user", "anchor", {
        startsAt: anchor.startsAt.toISOString(),
        durationMinutes: 20,
        timeZone: "Europe/Prague",
        scope: "following",
      }),
    ).rejects.toThrow("already has this exercise");
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
    expect(prisma.exerciseSeries.create).not.toHaveBeenCalled();
  });
  it("detaches the stopped anchor so repetition stays switched off", async () => {
    await service.move("user", "anchor", {
      startsAt: anchor.startsAt.toISOString(),
      durationMinutes: 10,
      timeZone: "Europe/Prague",
      repeat: null,
    });
    expect(
      prisma.scheduledExercise.update.mock.calls[0]![0].data.seriesId,
    ).toBeNull();
    expect(
      prisma.scheduledExercise.update.mock.calls[0]![0].data.undoState,
    ).toEqual(expect.objectContaining({ seriesId: "series" }));
    expect(prisma.exerciseSeries.update).toHaveBeenCalledWith({
      where: { id: "series" },
      data: { until: "2099-06-09" },
    });
  });
  it("regenerates around completed occurrences without duplicating or changing their results", async () => {
    const completed = {
      ...anchor,
      id: "completed",
      startsAt: new Date("2099-06-11T08:00:00Z"),
      completedAt: new Date("2099-06-11T08:00:00Z"),
      rating: 5,
    };
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([anchor])
      .mockResolvedValueOnce([completed]);
    await service.move("user", "anchor", {
      startsAt: anchor.startsAt.toISOString(),
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      repeat: {
        days: [1, 2, 3, 4, 5, 6, 7],
        endType: "date",
        weeks: 4,
        until: "2099-06-12",
      },
    });
    expect(prisma.scheduledExercise.create).toHaveBeenCalledTimes(1);
    expect(prisma.scheduledExercise.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        startsAt: new Date("2099-06-12T08:00:00Z"),
      }),
    });
    expect(
      prisma.scheduledExercise.update.mock.calls.every(
        ([args]) => args.where.id !== "completed",
      ),
    ).toBe(true);
  });
  it.each([4, 5])(
    "only extends an existing series when its week count changes (%i)",
    async (weeks) => {
      prisma.exerciseSeries.findUnique.mockResolvedValue({
        id: "series",
        dogId: "dog",
        days: [3],
        endType: "weeks",
        weeks: 4,
        startsAt: new Date("2099-05-20T08:00:00Z"),
        until: "2099-06-16",
        timeZone: "Europe/Prague",
        time: "10:00:00",
        durationMinutes: 10,
      });
      // The series rows, its completed occurrences, then the taken times.
      prisma.scheduledExercise.findMany
        .mockResolvedValueOnce([anchor])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      await service.move("user", "anchor", {
        startsAt: anchor.startsAt.toISOString(),
        durationMinutes: 10,
        timeZone: "Europe/Prague",
        repeat: { days: [1, 3, 5], endType: "weeks", weeks },
      });
      expect(prisma.exerciseSeries.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          until: weeks === 4 ? "2099-06-16" : "2099-07-14",
        }),
      });
    },
  );
  it("keeps notes and media on the same occurrence day and undoes additions and removals together", async () => {
    const removed = {
      ...anchor,
      id: "removed",
      startsAt: new Date("2099-06-11T08:00:00Z"),
      note: "Keep this video and note",
    };
    const retained = {
      ...anchor,
      id: "retained",
      startsAt: new Date("2099-06-12T08:00:00Z"),
      note: "Still on the twelfth",
    };
    const days = ["2099-06-12", "2099-06-13"].map(
      (day) => new Date(day).getUTCDay() || 7,
    );
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([anchor, removed, retained])
      .mockResolvedValueOnce([]);
    const result = await service.move("user", "anchor", {
      startsAt: anchor.startsAt.toISOString(),
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      repeat: { days, endType: "date", weeks: 4, until: "2099-06-13" },
    });
    if (!("token" in result)) throw new Error("Missing Undo token");
    expect(result).toEqual({ token: expect.any(String), count: 3 });
    const updates = prisma.scheduledExercise.update.mock.calls.map(
      ([args]) => args,
    );
    expect(updates.find(({ where }) => where.id === "removed")?.data).toEqual(
      expect.objectContaining({
        deletedAt: expect.any(Date),
        undoToken: result.token,
        undoState: expect.objectContaining({
          note: removed.note,
          startsAt: removed.startsAt.toISOString(),
        }),
      }),
    );
    expect(updates.find(({ where }) => where.id === "retained")?.data).toEqual(
      expect.objectContaining({
        startsAt: retained.startsAt,
        seriesId: "next-series",
        undoToken: result.token,
      }),
    );
    expect(prisma.scheduledExercise.create).toHaveBeenCalledOnce();
    const created = prisma.scheduledExercise.create.mock.calls[0]![0].data;
    expect(created).toEqual(
      expect.objectContaining({
        startsAt: new Date("2099-06-13T08:00:00Z"),
        undoToken: result.token,
      }),
    );
    const changed = updates.map(({ where, data }) => ({
      ...anchor,
      ...data,
      id: where.id!,
    }));
    prisma.scheduledExercise.findFirst.mockResolvedValue(changed[0] as never);
    prisma.scheduledExercise.findMany
      .mockResolvedValueOnce([...changed, { ...anchor, ...created }] as never)
      .mockResolvedValueOnce([]);
    await service.undo("user", "anchor", result.token!);
    expect(prisma.scheduledExercise.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "removed", undoToken: result.token },
        data: expect.objectContaining({
          deletedAt: null,
          note: removed.note,
          startsAt: removed.startsAt,
          seriesId: "series",
        }),
      }),
    );
    expect(prisma.scheduledExercise.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: created.id, undoToken: result.token },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          undoToken: null,
        }),
      }),
    );
    expect(prisma.exerciseSeries.update).toHaveBeenLastCalledWith({
      where: { id: "series" },
      data: { until: "2099-07-07" },
    });
  });
  it("restores the original series boundary after undoing a time shift", async () => {
    const result = await service.move("user", "anchor", {
      startsAt: "2099-06-10T16:00:00Z",
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      scope: "following",
    });
    if (!("token" in result)) throw new Error("Missing Undo token");
    const changed = prisma.scheduledExercise.update.mock.calls.map(
      ([args]) => ({ ...anchor, ...args.data, id: args.where.id! }),
    );
    prisma.scheduledExercise.findFirst.mockResolvedValue(changed[0] as never);
    prisma.scheduledExercise.findMany.mockResolvedValueOnce(changed as never);
    prisma.scheduledExercise.updateMany.mockClear();
    await service.undo("user", "anchor", result.token!);
    // Set the batch aside, then restore both rows.
    expect(prisma.scheduledExercise.updateMany).toHaveBeenCalledTimes(3);
    expect(prisma.exerciseSeries.update).toHaveBeenLastCalledWith({
      where: { id: "series" },
      data: { until: "2099-07-07" },
    });
  });
  it("rejects undo of a series edit after one of its occurrences changes again", async () => {
    const result = await service.move("user", "anchor", {
      startsAt: "2099-06-10T16:00:00Z",
      durationMinutes: 20,
      timeZone: "Europe/Prague",
      scope: "following",
    });
    if (!("token" in result)) throw new Error("Missing Undo token");
    const first = prisma.scheduledExercise.update.mock.calls[0]![0];
    const changed = { ...anchor, ...first.data };
    prisma.scheduledExercise.findFirst.mockResolvedValue(changed as never);
    prisma.scheduledExercise.findMany.mockResolvedValue([changed] as never);
    prisma.scheduledExercise.updateMany.mockClear();
    await expect(service.undo("user", "anchor", result.token!)).rejects.toThrow(
      "no longer be undone",
    );
    expect(prisma.scheduledExercise.updateMany).not.toHaveBeenCalled();
  });
});
