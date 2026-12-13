import { useRef, useState } from "react";
import { useAtom } from "jotai";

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
  const [drafts, setDrafts] = useAtom(resultDraftsAtom);
  const key = `${user?.id}:${event.id}`;
  const draft = drafts[key];
  const [base] = useState(() => draftBase(event));
  const discarded = useRef(false);
  return {
    values: draft?.base === draftBase(event) ? draft.values : undefined,
    /** Saved, deleted or reopened: the draft has nothing left to restore. */
    discard: () => {
      discarded.current = true;
    },
    keep: (values: EventResultValues) =>
      setDrafts(({ [key]: _, ...rest }) =>
        discarded.current || draftBase({ ...event, ...values }) === base
          ? rest
          : { ...rest, [key]: { values, base } },
      ),
  };
}
