import { afterEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { localDayOf } from "@/shared/domain/local-calendar";
import { seedRecurrence } from "./seed-recurrence";

function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-28T08:00:00Z"));
  const prisma = mockDeep<PrismaService>();
  prisma.$transaction.mockImplementation(async (callback: unknown) =>
    (callback as (tx: unknown) => Promise<unknown>)(prisma),
  );
  prisma.dog.findMany.mockResolvedValue([
    { id: "dog", goals: [{ exercises: [{ exerciseId: "exercise" }] }] },
    { id: "empty", goals: [] },
  ] as never);
  prisma.exerciseSeries.findUnique.mockResolvedValue(null);
  prisma.scheduledExercise.findMany.mockResolvedValue([]);
  return prisma;
}
afterEach(() => vi.useRealTimers());

describe("recurring training seed", () => {
  it("creates independent completed, overdue and upcoming occurrences across DST for exercises and lessons", async () => {
    const prisma = setup();
    await seedRecurrence(prisma);
    expect(prisma.exerciseSeries.create).toHaveBeenCalledTimes(2);
    const batches = prisma.scheduledExercise.createMany.mock.calls.map(
      ([input]) => input!.data,
    );
    const exercises = Array.isArray(batches[0]) ? batches[0] : [batches[0]!];
    const lessons = Array.isArray(batches[1]) ? batches[1] : [batches[1]!];
    expect(exercises).toHaveLength(8);
    expect(lessons).toHaveLength(4);
    expect(exercises[0]).toMatchObject({
      seriesId: "seed-series-exercise-dog",
      completedAt: new Date("2026-10-21T17:00:00Z"),
      rating: 4,
      successfulAttempts: 8,
      elapsedSeconds: 300,
      totalAttempts: 10,
    });
    expect(exercises[1]).toMatchObject({
      startsAt: new Date("2026-10-22T17:00:00Z"),
    });
    expect(exercises[1]!.completedAt).toBeUndefined();
    expect(exercises[2]).toMatchObject({
      startsAt: new Date("2026-10-28T18:00:00Z"),
    });
    expect(new Set(exercises.map((row) => row.id)).size).toBe(exercises.length);
    expect(lessons[0]).toMatchObject({
      kind: "lesson",
      exerciseId: null,
      durationMinutes: 60,
    });
    expect(lessons.every((row) => row.rating === undefined)).toBe(true);
    expect(
      exercises.slice(1).every((row) => row.successfulAttempts === undefined),
    ).toBe(true);
  });

  it("does not recreate occurrences or overwrite rules when an edited series already exists", async () => {
    const prisma = setup();
    const ids = new Set<string>();
    prisma.exerciseSeries.findUnique.mockImplementation(
      (input) =>
        Promise.resolve(
          ids.has(input.where.id!) ? { id: input.where.id } : null,
        ) as never,
    );
    prisma.exerciseSeries.create.mockImplementation((input) => {
      ids.add(input.data.id!);
      return Promise.resolve(input.data) as never;
    });
    await seedRecurrence(prisma);
    vi.setSystemTime(new Date("2026-11-02T08:00:00Z"));
    await seedRecurrence(prisma);
    expect(prisma.exerciseSeries.create).toHaveBeenCalledTimes(2);
    expect(prisma.scheduledExercise.createMany).toHaveBeenCalledTimes(2);
    expect(prisma.exerciseSeries.update).not.toHaveBeenCalled();
    expect(prisma.scheduledExercise.update).not.toHaveBeenCalled();
  });

  it("keeps existing sessions' days free of duplicate exercises", async () => {
    const prisma = setup();
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { startsAt: new Date("2026-10-28T09:00:00Z") },
    ] as never);
    await seedRecurrence(prisma);
    const data = prisma.scheduledExercise.createMany.mock.calls[0]![0]!.data;
    const rows = Array.isArray(data) ? data : [data];
    const dayOf = localDayOf("Europe/Prague");
    expect(
      rows.some((row) => dayOf(new Date(row.startsAt)) === "2026-10-28"),
    ).toBe(false);
    expect(rows).toHaveLength(7);
  });
});
