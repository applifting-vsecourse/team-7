import { useRef, useState } from "react";
import { useDrag } from "react-aria";

import { withViewTransition } from "@/lib/motion";
import { transitionName } from "@/lib/utils";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import {
  scheduledEventDragType,
  type DraggedEvent,
} from "@/features/events/lib/calendarDrag";

type Options = {
  scheduledEvent?: ScheduledEvent;
  state: "upcoming" | "completed" | "unfinished";
  isDraggable: boolean;
  historyOnly: boolean;
};

export function useEventTile({
  scheduledEvent,
  state,
  isDraggable,
  historyOnly,
}: Options) {
  const [isOpen, setIsOpen] = useState(false);
  // The tile grows into its dialog and shrinks back (view transition). It
  // carries the shared name only during the morph; a permanent name would
  // make it fly on every route change and break the calendar's period slide.
  const tileRef = useRef<HTMLElement>(null);
  const setTileName = (name: string) => {
    if (tileRef.current) tileRef.current.style.viewTransitionName = name;
  };
  const morphName = transitionName(
    "event",
    scheduledEvent?.id ?? "",
  ).viewTransitionName;
  const open = () => {
    setTileName(morphName);
    void withViewTransition(() => {
      setTileName("");
      setIsOpen(true);
    });
  };
  const close = () => {
    void withViewTransition(() => {
      setIsOpen(false);
      setTileName(morphName);
    }).finally(() => setTileName(""));
  };
  // Celebrates only a change seen on screen, not tiles that load completed.
  const [shownState, setShownState] = useState(state);
  const [justCompleted, setJustCompleted] = useState(false);
  if (state !== shownState) {
    setShownState(state);
    setJustCompleted(state === "completed");
  }
  // Pointer dragging only; keyboard and touch users move a training from its dialog.
  const { dragProps, isDragging } = useDrag({
    isDisabled:
      !isDraggable || !scheduledEvent || historyOnly || state === "completed",
    hasDragButton: true,
    getAllowedDropOperations: () => ["move"],
    getItems: () => [
      {
        [scheduledEventDragType]: JSON.stringify({
          id: scheduledEvent!.id,
          startsAt: scheduledEvent!.startsAt,
          durationMinutes: scheduledEvent!.durationMinutes,
        } satisfies DraggedEvent),
      },
    ],
  });
  return { isOpen, tileRef, open, close, justCompleted, dragProps, isDragging };
}
