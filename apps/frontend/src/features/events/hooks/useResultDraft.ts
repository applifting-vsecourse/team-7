import { useRef, useState } from "react";
import { useStore } from "jotai";

import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  draftBase,
  resultDraftsAtom,
} from "@/features/events/atoms/resultDraftsAtom";
import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";

/** Keeps an unsaved result of this user's scheduled exercise once its dialog unmounts. */
export function useResultDraft(event: ScheduledEvent) {
  const { user } = useSession();
  const store = useStore();
  const key = `${user?.id}:${event.id}`;
  const [base] = useState(() => draftBase(event));
  // Read once: the form takes it as default values and nothing else re-renders on drafts.
  const [values] = useState(() => {
    const draft = store.get(resultDraftsAtom)[key];
    return draft?.base === base ? draft.values : undefined;
  });
  const discarded = useRef(false);
  return {
    values,
    /** Saved or reopened: the draft has nothing left to restore. */
    discard: () => {
      discarded.current = true;
    },
    keep: (current: EventResultValues) =>
      store.set(resultDraftsAtom, ({ [key]: _, ...rest }) =>
        discarded.current || draftBase({ ...event, ...current }) === base
          ? rest
          : { ...rest, [key]: { values: current, base } },
      ),
  };
}
