import type { ComponentProps, Ref } from "react";
import { useRef } from "react";
import { isTextDropItem, mergeRefs, useDrop } from "react-aria";
import type { DropItem } from "react-aria";

import { cn } from "@/lib/utils";

import type { MoveEvent } from "@/features/events/api/eventMutations";
import {
  draggedEventSchema,
  moveToDay,
  scheduledEventDragType,
} from "@/features/events/lib/calendarDrag";

type CalendarDayProps = ComponentProps<"section"> & {
  ref?: Ref<HTMLElement>;
  date: Date;
  isToday: boolean;
  isPast: boolean;
  onMove: (event: MoveEvent) => void;
};

/** A day column that accepts trainings dragged from other days. */
export function CalendarDay({
  ref,
  date,
  isToday,
  isPast,
  onMove,
  className,
  children,
  ...props
}: CalendarDayProps) {
  const dropRef = useRef<HTMLElement>(null);
  const drop = async (items: DropItem[]) => {
    const item = items
      .filter(isTextDropItem)
      .find((dropItem) => dropItem.types.has(scheduledEventDragType));
    if (!item) return;
    const dragged = draggedEventSchema.parse(
      JSON.parse(await item.getText(scheduledEventDragType)),
    );
    const startsAt = moveToDay(dragged.startsAt, date);
    if (!startsAt) return;
    onMove({
      id: dragged.id,
      startsAt,
      durationMinutes: dragged.durationMinutes,
    });
  };
  const { dropProps, isDropTarget } = useDrop({
    ref: dropRef,
    // Trainings can only be moved to today or later, as in the move dialog.
    isDisabled: isPast,
    getDropOperation: (types) =>
      types.has(scheduledEventDragType) ? "move" : "cancel",
    onDrop: ({ items }) => void drop(items),
  });

  return (
    <section
      {...props}
      {...dropProps}
      ref={mergeRefs(ref, dropRef)}
      className={cn(
        "box-content flex w-calendar-cell shrink-0 flex-col gap-3 rounded-2xl px-3 pt-2 pb-3",
        isToday && "bg-accent text-accent-foreground",
        isDropTarget &&
          (isToday
            ? "ring-2 ring-accent-foreground ring-inset"
            : "bg-accent-soft"),
        className,
      )}
    >
      {children}
    </section>
  );
}
