import { api } from "@/lib/api-client";

import type { ScheduleValues } from "@/features/events/schemas/scheduleSchema";

type ScheduleRow = ScheduleValues["exercises"][number];

const scheduleDetails = ({
  date,
  time,
  durationMinutes,
  repeat,
}: ScheduleRow) => ({
  startsAt: new Date(`${date}T${time}`).toISOString(),
  durationMinutes,
  ...(repeat ? { repeat } : {}),
});

export async function scheduleExercises(
  dogId: string,
  { exercises }: ScheduleValues,
) {
  await api.post("events", {
    json: {
      dogId,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      exercises: exercises.map((row) => ({
        exerciseId: row.exerciseId,
        ...scheduleDetails(row),
      })),
    },
  });
}

export async function scheduleLesson(dogId: string, row: ScheduleRow) {
  await api.post("events/lessons", {
    json: {
      dogId,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...scheduleDetails(row),
    },
  });
}
