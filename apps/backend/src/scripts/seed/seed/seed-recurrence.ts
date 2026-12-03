import { PrismaService } from "@/core/prisma/prisma.service";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import { localDayOf, shiftDay } from "@/shared/domain/local-calendar";
import { atLocalTime, recurrenceDates } from "@/shared/domain/recurrence";

/** Stable demo series: rerunning the seed never recreates removed occurrences
 * or overwrites a handler's rule changes, exceptions or results. */
export async function seedRecurrence(prisma: PrismaService): Promise<void> {
  const timeZone = "Europe/Prague";
  const dayOf = localDayOf(timeZone);
  const firstDay = shiftDay(dayOf(new Date()), -7);
  const weekday = new Date(firstDay).getUTCDay() || 7;
  const dogs = await prisma.dog.findMany({
    where: { archivedAt: null },
    select: {
      id: true,
      goals: {
        where: {
          status: "in_progress",
          exercises: { some: { status: "in_progress" } },
        },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          exercises: {
            where: { status: "in_progress" },
            orderBy: dogExerciseOrder,
            take: 1,
            select: { exerciseId: true },
          },
        },
      },
    },
  });
  for (const dog of dogs) {
    const exercise = dog.goals[0]?.exercises[0];
    if (!exercise) continue;
    for (const kind of ["exercise", "lesson"] as const) {
      await prisma.$transaction(async (tx) => {
        const id = `seed-series-${kind}-${dog.id}`;
        if (await tx.exerciseSeries.findUnique({ where: { id } })) return;
        const startsAt = atLocalTime(
          firstDay,
          kind === "exercise" ? "19:00:00" : "17:00:00",
          timeZone,
        );
        const repeat = {
          days: kind === "exercise" ? [weekday, (weekday % 7) + 1] : [weekday],
          endType: "weeks" as const,
          weeks: 4,
        };
        const { dates, until, time } = recurrenceDates(
          startsAt,
          repeat,
          timeZone,
        );
        // Existing daily/history examples (or real sessions) keep their day.
        const existing =
          kind === "exercise"
            ? await tx.scheduledExercise.findMany({
                where: {
                  dogId: dog.id,
                  exerciseId: exercise.exerciseId,
                  deletedAt: null,
                },
                select: { startsAt: true },
              })
            : [];
        const occupied = new Set(
          existing.map((event) => dayOf(event.startsAt)),
        );
        const available = dates.filter((date) => !occupied.has(dayOf(date)));
        if (!available.length) return;
        const durationMinutes = kind === "exercise" ? 15 : 60;
        await tx.exerciseSeries.create({
          data: {
            id,
            dogId: dog.id,
            ...repeat,
            startsAt,
            until,
            time,
            timeZone,
            durationMinutes,
          },
        });
        await tx.scheduledExercise.createMany({
          data: available.map((date, index) => ({
            id: `${id}-${dayOf(date)}`,
            seriesId: id,
            dogId: dog.id,
            exerciseId: kind === "exercise" ? exercise.exerciseId : null,
            kind,
            startsAt: date,
            durationMinutes,
            // One completed occurrence alongside overdue and upcoming ones.
            ...(index === 0 && date < new Date()
              ? {
                  completedAt: date,
                  ...(kind === "exercise"
                    ? {
                        rating: 4,
                        successfulAttempts: 8,
                        elapsedSeconds: 300,
                        totalAttempts: 10,
                        note: "Pravidelný trénink.",
                      }
                    : {}),
                }
              : {}),
          })),
        });
      });
    }
  }
}
