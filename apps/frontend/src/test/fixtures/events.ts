import type { z } from "zod";

import type { eventSchema } from "@/entities/event/api/eventsQueryOptions";

type EventInput = z.input<typeof eventSchema>;

export function createScheduledExercise(
  overrides: Partial<EventInput> = {},
): EventInput {
  return {
    id: "event-a",
    kind: "exercise",
    dogId: "dog-a",
    startsAt: "2099-01-02T08:00:00Z",
    durationMinutes: 10,
    rating: null,
    note: null,
    completedAt: null,
    paused: false,
    hasVideo: false,
    dog: { id: "dog-a", name: "Mája", avatarVersion: null },
    exercise: {
      id: "e1",
      name: "Recall",
      procedure: null,
      goal: {
        id: "g1",
        name: "Reliable recall",
        discipline: { id: "d1", name: "Obedience" },
      },
    },
    ...overrides,
  };
}
