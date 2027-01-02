import { atom } from "jotai";

import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";

// `base` is a staleness check of the result the draft was written against, not a cached query result.
type ResultDraft = { values: EventResultValues; base: string };

/** Unsaved rating and note per user and scheduled exercise, kept after the dialog unmounts. */
export const resultDraftsAtom = atom<Record<string, ResultDraft>>({});

/** A draft only applies to the result it was written against. */
export function draftBase(event: ScheduledEvent) {
  return JSON.stringify([
    event.rating ?? 0,
    event.note ?? "",
    event.completedAt ?? null,
  ]);
}
