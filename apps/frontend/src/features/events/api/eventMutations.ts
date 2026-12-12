import { z } from "zod";

import { api } from "@/lib/api-client";

import type { RepeatRule } from "@/features/events/schemas/scheduleSchema";

export type EventScope = "single" | "following";

type EventResult = {
  rating?: number;
  note?: string;
  successfulAttempts?: number | null;
  totalAttempts?: number | null;
  elapsedSeconds?: number | null;
};

const undoSchema = z.object({
  token: z.string(),
  count: z.number().optional(),
});
export type EventUndo = z.infer<typeof undoSchema>;

const eventPath = (id: string) => `events/${encodeURIComponent(id)}`;

function readUndo(response: unknown) {
  const result = undoSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function saveEventResult(id: string, values: EventResult) {
  return readUndo(
    await api.patch(`${eventPath(id)}/result`, { json: values }).json(),
  );
}

type EventSchedule = {
  startsAt: Date;
  durationMinutes: number;
  repeat?: RepeatRule | null;
  scope?: EventScope;
};

function patchEventSchedule(
  id: string,
  { startsAt, ...fields }: EventSchedule,
) {
  return api.patch(`${eventPath(id)}/schedule`, {
    json: {
      startsAt: startsAt.toISOString(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...fields,
    },
  });
}

export async function rescheduleEvent(id: string, values: EventSchedule) {
  return readUndo(await patchEventSchedule(id, values).json());
}

export type MoveEvent = Pick<EventSchedule, "startsAt" | "durationMinutes"> & {
  id: string;
};

export async function moveEvent({ id, ...values }: MoveEvent) {
  await patchEventSchedule(id, values);
}

export async function deleteEvent(id: string, scope: EventScope = "single") {
  return undoSchema.parse(
    await api.delete(eventPath(id), { searchParams: { scope } }).json(),
  );
}

export async function reopenEvent(id: string) {
  return undoSchema.parse(await api.post(`${eventPath(id)}/reopen`).json());
}

export async function undoEvent(id: string, token: string) {
  await api.post(`${eventPath(id)}/undo`, { json: { token } });
}
